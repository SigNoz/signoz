import uuid
from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests
from wiremock.resources.mappings import Mapping

from fixtures import types
from fixtures.auth import (
    USER_ADMIN_EMAIL,
    USER_ADMIN_PASSWORD,
    add_license,
    change_user_role,
    create_active_user,
)
from fixtures.derivedmetrics import (
    DERIVED_METRICS_URL,
    create_derived_metric,
    delete_all_derived_metrics,
    list_derived_metrics,
)
from fixtures.role import transaction_group

user_password = "password123Z$"
editor_email = "derived-metric-editor@integration.test"
viewer_email = "derived-metric-viewer@integration.test"
creator_role = "derived-metric-creator"
creator_email = "derived-metric-creator@integration.test"
scoped_role = "derived-metric-scoped"
scoped_email = "derived-metric-scoped@integration.test"

# Two definitions per run: the scoped role is granted read and delete on the first only.
probe_name = f"signoz.derived.it.authz_{uuid.uuid4().hex[:8]}.probe"
other_name = f"signoz.derived.it.authz_{uuid.uuid4().hex[:8]}.other"

COUNT_EVERY_LOG = {"signal": "logs", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": []}


def test_setup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)

    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    delete_all_derived_metrics(signoz, admin_token)
    for name in (probe_name, other_name):
        response = create_derived_metric(signoz, admin_token, {**COUNT_EVERY_LOG, "name": name})
        assert response.status_code == HTTPStatus.CREATED, response.text
    probe_id = next(definition["id"] for definition in list_derived_metrics(signoz, admin_token) if definition["name"] == probe_name)

    headers = {"Authorization": f"Bearer {admin_token}"}

    # A --reuse stack keeps users and roles from earlier runs, and probe_id changes every run.
    response = requests.get(signoz.self.host_configs["8080"].get("/api/v1/roles"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    existing_roles = {role["name"]: role["id"] for role in response.json()["data"]}
    grants = {
        creator_role: [transaction_group("create", "metaresource", "derived-metric", ["*"])],
        scoped_role: [
            transaction_group("read", "metaresource", "derived-metric", [probe_id]),
            transaction_group("delete", "metaresource", "derived-metric", [probe_id]),
        ],
    }
    for name, transaction_groups in grants.items():
        if name not in existing_roles:
            create_role(admin_token, name, transaction_groups)
            continue
        response = requests.put(
            signoz.self.host_configs["8080"].get(f"/api/v1/roles/{existing_roles[name]}"),
            json={"description": "", "transactionGroups": transaction_groups},
            headers=headers,
            timeout=5,
        )
        assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    response = requests.get(signoz.self.host_configs["8080"].get("/api/v2/users"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    existing_emails = {user["email"] for user in response.json()["data"]}
    for email, role in (
        (editor_email, "signoz-editor"),
        (viewer_email, "signoz-viewer"),
        (creator_email, creator_role),
        (scoped_email, scoped_role),
    ):
        if email in existing_emails:
            continue
        user_id = create_active_user(signoz, admin_token, email=email, role="signoz-viewer", password=user_password)
        if role != "signoz-viewer":
            change_user_role(signoz, admin_token, user_id, "signoz-viewer", role)


@pytest.mark.parametrize(
    ("email", "expected"),
    [
        (USER_ADMIN_EMAIL, HTTPStatus.OK),
        (editor_email, HTTPStatus.OK),
        (viewer_email, HTTPStatus.OK),
        (creator_email, HTTPStatus.FORBIDDEN),
    ],
    ids=["admin", "editor", "viewer", "creator"],
)
def test_list_needs_list_grant(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    email: str,
    expected: HTTPStatus,
) -> None:
    token = get_token(email, USER_ADMIN_PASSWORD if email == USER_ADMIN_EMAIL else user_password)

    response = requests.get(signoz.self.host_configs["8080"].get(DERIVED_METRICS_URL), headers={"Authorization": f"Bearer {token}"}, timeout=5)

    assert response.status_code == expected, response.text
    if expected == HTTPStatus.FORBIDDEN:
        assert "derived-metric:list" in response.text


@pytest.mark.parametrize(
    ("email", "name", "expected"),
    [
        (USER_ADMIN_EMAIL, probe_name, HTTPStatus.OK),
        (editor_email, probe_name, HTTPStatus.OK),
        (viewer_email, probe_name, HTTPStatus.OK),
        (creator_email, probe_name, HTTPStatus.FORBIDDEN),
        (scoped_email, probe_name, HTTPStatus.OK),
        (scoped_email, other_name, HTTPStatus.FORBIDDEN),
    ],
    ids=["admin", "editor", "viewer", "creator", "scoped_granted", "scoped_other"],
)
def test_get_needs_read_grant(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    email: str,
    name: str,
    expected: HTTPStatus,
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    definition_id = next(definition["id"] for definition in list_derived_metrics(signoz, admin_token) if definition["name"] == name)
    token = get_token(email, USER_ADMIN_PASSWORD if email == USER_ADMIN_EMAIL else user_password)

    response = requests.get(signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{definition_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=5)

    assert response.status_code == expected, response.text
    if expected == HTTPStatus.FORBIDDEN:
        assert "derived-metric:read" in response.text


@pytest.mark.parametrize(
    ("email", "expected"),
    [
        (editor_email, HTTPStatus.FORBIDDEN),
        (viewer_email, HTTPStatus.FORBIDDEN),
        (creator_email, HTTPStatus.OK),
        (USER_ADMIN_EMAIL, HTTPStatus.OK),
    ],
    ids=["editor", "viewer", "creator", "admin"],
)
def test_preview_needs_create_grant(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    email: str,
    expected: HTTPStatus,
) -> None:
    token = get_token(email, USER_ADMIN_PASSWORD if email == USER_ADMIN_EMAIL else user_password)

    response = requests.post(
        signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/preview"),
        headers={"Authorization": f"Bearer {token}"},
        json={"signal": "logs", "filter": {"expression": ""}, "labels": []},
        timeout=30,
    )

    assert response.status_code == expected, response.text
    if expected == HTTPStatus.FORBIDDEN:
        assert "derived-metric:create" in response.text


@pytest.mark.parametrize(
    ("email", "expected"),
    [
        (editor_email, HTTPStatus.FORBIDDEN),
        (viewer_email, HTTPStatus.FORBIDDEN),
        (creator_email, HTTPStatus.CREATED),
        (USER_ADMIN_EMAIL, HTTPStatus.CREATED),
    ],
    ids=["editor", "viewer", "creator", "admin"],
)
def test_create_needs_create_grant(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    email: str,
    expected: HTTPStatus,
) -> None:
    token = get_token(email, USER_ADMIN_PASSWORD if email == USER_ADMIN_EMAIL else user_password)

    response = create_derived_metric(signoz, token, {**COUNT_EVERY_LOG, "name": f"signoz.derived.it.authz_{uuid.uuid4().hex[:8]}.created"})

    assert response.status_code == expected, response.text
    if expected == HTTPStatus.FORBIDDEN:
        assert "derived-metric:create" in response.text


@pytest.mark.parametrize(
    ("email", "name", "expected"),
    [
        (editor_email, probe_name, HTTPStatus.FORBIDDEN),
        (viewer_email, probe_name, HTTPStatus.FORBIDDEN),
        (scoped_email, other_name, HTTPStatus.FORBIDDEN),
        (scoped_email, probe_name, HTTPStatus.NO_CONTENT),
        (USER_ADMIN_EMAIL, other_name, HTTPStatus.NO_CONTENT),
    ],
    ids=["editor", "viewer", "scoped_other", "scoped_granted", "admin"],
)
def test_delete_needs_delete_grant(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    email: str,
    name: str,
    expected: HTTPStatus,
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    definition_id = next(definition["id"] for definition in list_derived_metrics(signoz, admin_token) if definition["name"] == name)
    token = get_token(email, USER_ADMIN_PASSWORD if email == USER_ADMIN_EMAIL else user_password)

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{definition_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=5)

    assert response.status_code == expected, response.text
    if expected == HTTPStatus.FORBIDDEN:
        assert "derived-metric:delete" in response.text
