import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, create_active_user

LOG_PIPELINES_BASE = "/api/v2/log_pipelines"

CONTENT = {
    "displayName": "Checkout logs",
    "description": "Drops passwords from the checkout logs.",
    "filter": "resource.service.name = 'checkout'",
    "spec": {
        "operators": [{"name": "drop-password", "enabled": True, "config": {"kind": "remove", "spec": {"field": {"name": "password", "fieldContext": "attribute"}}}}],
    },
}


def test_lifecycle(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    headers = {"Authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"}
    collection = signoz.self.host_configs["8080"].get(LOG_PIPELINES_BASE)

    response = requests.post(collection, json={"generateName": True, **CONTENT}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.CREATED, response.text
    created = response.json()["data"]
    assert created["state"] == "disabled"
    assert created["name"].startswith("checkout-logs-")
    item = signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/{created['id']}")

    response = requests.get(item, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    got = response.json()["data"]
    assert got == created

    listed = requests.get(collection, headers=headers, timeout=5).json()["data"]["pipelines"]
    assert listed == [{key: value for key, value in got.items() if key != "spec"}]

    response = requests.put(item, json={**CONTENT, "displayName": "Renamed", "state": "disabled", "updatedAt": created["updatedAt"]}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    updated = response.json()["data"]
    assert (updated["displayName"], updated["name"]) == ("Renamed", created["name"])

    response = requests.put(item, json={**CONTENT, "state": "enabled", "updatedAt": created["updatedAt"]}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.CONFLICT, response.text

    response = requests.put(item, json={**CONTENT, "state": "enabled", "updatedAt": updated["updatedAt"]}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    enabled = response.json()["data"]
    assert enabled["state"] == "enabled"

    response = requests.delete(item, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    assert requests.get(collection, headers=headers, timeout=5).json()["data"]["pipelines"] == []
    assert requests.get(item, headers=headers, timeout=5).status_code == HTTPStatus.NOT_FOUND
    assert requests.delete(item, headers=headers, timeout=5).status_code == HTTPStatus.NOT_FOUND
    response = requests.put(item, json={**CONTENT, "state": "enabled", "updatedAt": enabled["updatedAt"]}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NOT_FOUND, response.text


def test_name_is_unique(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    headers = {"Authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"}
    collection = signoz.self.host_configs["8080"].get(LOG_PIPELINES_BASE)

    response = requests.post(collection, json={"name": "checkout", **CONTENT}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.CREATED, response.text
    created = response.json()["data"]

    response = requests.post(collection, json={"name": "checkout", **CONTENT}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.CONFLICT, response.text
    assert response.json()["error"]["code"] == "log_pipeline_name_taken"

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/{created['id']}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    response = requests.post(collection, json={"name": "checkout", **CONTENT}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.CREATED, response.text
    recreated = response.json()["data"]

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/{recreated['id']}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text


@pytest.mark.parametrize(
    "content",
    [
        pytest.param({**CONTENT, "filter": "service.name ="}, id="filter_syntax_error"),
    ],
)
def test_save_requires_compile(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    content: dict,
):
    headers = {"Authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"}
    collection = signoz.self.host_configs["8080"].get(LOG_PIPELINES_BASE)

    response = requests.post(collection, json={"generateName": True, **content}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "log_pipeline_invalid_input"


def test_reorder_after_concurrent_creates(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    headers = {"Authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"}
    collection = signoz.self.host_configs["8080"].get(LOG_PIPELINES_BASE)
    position = signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/position")

    with ThreadPoolExecutor(max_workers=8) as executor:
        responses = list(executor.map(lambda idx: requests.post(collection, json={"name": f"pipeline-{idx}", **CONTENT}, headers=headers, timeout=10), range(8)))
    assert [response.status_code for response in responses] == [HTTPStatus.CREATED] * 8, [response.text for response in responses]

    listed = requests.get(collection, headers=headers, timeout=5).json()["data"]
    ids = [pipeline["id"] for pipeline in listed["pipelines"]]
    assert len(ids) == 8
    assert listed["total"] == 8

    page = requests.get(collection, params={"limit": 3, "offset": 2}, headers=headers, timeout=5).json()["data"]
    assert [pipeline["id"] for pipeline in page["pipelines"]] == ids[2:5]
    assert page["total"] == 8
    past_the_end = requests.get(collection, params={"offset": 10}, headers=headers, timeout=5).json()["data"]
    assert past_the_end["pipelines"] == []
    assert past_the_end["total"] == 8
    filtered = requests.get(collection, params={"query": "name = 'pipeline-1'"}, headers=headers, timeout=5).json()["data"]
    assert [pipeline["name"] for pipeline in filtered["pipelines"]] == ["pipeline-1"]
    assert filtered["total"] == 1
    free_text = requests.get(collection, params={"query": "line-2"}, headers=headers, timeout=5).json()["data"]
    assert [pipeline["name"] for pipeline in free_text["pipelines"]] == ["pipeline-2"]
    assert requests.get(collection, params={"query": "state = 'disabled'"}, headers=headers, timeout=5).json()["data"]["total"] == 8
    assert requests.get(collection, params={"query": "state = 'enabled'"}, headers=headers, timeout=5).json()["data"]["total"] == 0
    response = requests.get(collection, params={"query": "owner = 'me'"}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    body = {"ids": ids[::-1]}

    response = requests.put(position, json={**body, "ids": ids[1:]}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    response = requests.put(position, json={"ids": [*ids, str(uuid.uuid4())]}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    response = requests.put(position, json=body, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    assert [pipeline["id"] for pipeline in requests.get(collection, headers=headers, timeout=5).json()["data"]["pipelines"]] == ids[::-1]

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/{ids[3]}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    response = requests.post(collection, json={"name": "last", **CONTENT}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.CREATED, response.text
    last = response.json()["data"]["id"]
    remaining = [pipeline_id for pipeline_id in ids[::-1] if pipeline_id != ids[3]]
    assert [pipeline["id"] for pipeline in requests.get(collection, headers=headers, timeout=5).json()["data"]["pipelines"]] == [*remaining, last]

    response = requests.put(position, json={"ids": [last, *remaining]}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    assert [pipeline["id"] for pipeline in requests.get(collection, headers=headers, timeout=5).json()["data"]["pipelines"]] == [last, *remaining]

    for pipeline_id in [last, *remaining]:
        response = requests.delete(signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/{pipeline_id}"), headers=headers, timeout=5)
        assert response.status_code == HTTPStatus.NO_CONTENT, response.text


def test_roles(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    password = "password123Z$"
    create_active_user(signoz, admin_token, email="editor+logpipelines@integration.test", role="signoz-editor", password=password)
    create_active_user(signoz, admin_token, email="viewer+logpipelines@integration.test", role="signoz-viewer", password=password)
    editor = {"Authorization": f"Bearer {get_token('editor+logpipelines@integration.test', password)}"}
    viewer = {"Authorization": f"Bearer {get_token('viewer+logpipelines@integration.test', password)}"}
    collection = signoz.self.host_configs["8080"].get(LOG_PIPELINES_BASE)
    position = signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/position")

    response = requests.post(collection, json={"name": "roles", **CONTENT}, headers=editor, timeout=5)
    assert response.status_code == HTTPStatus.CREATED, response.text
    created = response.json()["data"]
    item = signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/{created['id']}")

    assert requests.get(collection, headers=viewer, timeout=5).status_code == HTTPStatus.OK
    assert requests.get(item, headers=viewer, timeout=5).status_code == HTTPStatus.OK
    assert requests.post(collection, json={"name": "viewer", **CONTENT}, headers=viewer, timeout=5).status_code == HTTPStatus.FORBIDDEN
    assert requests.put(item, json={**CONTENT, "state": "enabled", "updatedAt": created["updatedAt"]}, headers=viewer, timeout=5).status_code == HTTPStatus.FORBIDDEN
    assert requests.put(position, json={"ids": [created["id"]]}, headers=viewer, timeout=5).status_code == HTTPStatus.FORBIDDEN
    assert requests.delete(item, headers=viewer, timeout=5).status_code == HTTPStatus.FORBIDDEN

    response = requests.put(item, json={**CONTENT, "state": "enabled", "updatedAt": created["updatedAt"]}, headers=editor, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    pipeline_ids = [pipeline["id"] for pipeline in requests.get(collection, headers=editor, timeout=5).json()["data"]["pipelines"]]
    assert requests.put(position, json={"ids": pipeline_ids[::-1]}, headers=editor, timeout=5).status_code == HTTPStatus.NO_CONTENT

    response = requests.delete(item, headers=editor, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text


def test_operator_name_may_be_empty(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    headers = {"Authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"}
    collection = signoz.self.host_configs["8080"].get(LOG_PIPELINES_BASE)
    content = {**CONTENT, "spec": {"operators": [{**CONTENT["spec"]["operators"][0], "name": ""}]}}

    response = requests.post(collection, json={"name": "unnamed", **content}, headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.CREATED, response.text
    created = response.json()["data"]
    assert [operator["name"] for operator in created["spec"]["operators"]] == [""]

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/{created['id']}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
