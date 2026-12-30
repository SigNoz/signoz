import hashlib
import time
import uuid
from collections.abc import Callable
from datetime import UTC, datetime
from http import HTTPStatus

import pytest
import requests
from sqlalchemy import sql

from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.types import Operation, SigNoz

SNIPS_BASE = "/api/v1/snips"


def test_create_and_resolve_with_query_and_fragment(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    create_resp = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": "/logs/logs-explorer?b=2&a=1#f2=y&f1=x"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert create_resp.status_code == HTTPStatus.CREATED, create_resp.text
    create_data = create_resp.json()["data"]
    assert list(create_data.keys()) == ["id"]
    snip_id = create_data["id"]

    get_resp = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{snip_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert get_resp.status_code == HTTPStatus.OK, get_resp.text
    data = get_resp.json()["data"]
    assert data["id"] == snip_id
    assert data["source"] == "user"
    assert data["path"] == "/logs/logs-explorer"
    assert data["query"] == "a=1&b=2"
    assert data["fragment"] == "f1=x&f2=y"
    assert "createdAt" in data
    assert "updatedAt" in data
    assert "lastSeenAt" in data
    assert "orgId" not in data
    assert "org_id" not in data
    assert "contentHash" not in data
    assert "content_hash" not in data


def test_create_deduplicates_reordered_params(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    first = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": "/traces-explorer?panelTypes=list&filter=a#z=2&y=1"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert first.status_code == HTTPStatus.CREATED, first.text

    second = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": "/traces-explorer?filter=a&panelTypes=list#y=1&z=2"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert second.status_code == HTTPStatus.CREATED, second.text
    assert second.json()["data"]["id"] == first.json()["data"]["id"]


def test_create_and_resolve_path_only(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    create_resp = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": "/traces-explorer"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert create_resp.status_code == HTTPStatus.CREATED, create_resp.text
    snip_id = create_resp.json()["data"]["id"]

    get_resp = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{snip_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert get_resp.status_code == HTTPStatus.OK, get_resp.text
    data = get_resp.json()["data"]
    assert data["path"] == "/traces-explorer"
    assert "query" not in data
    assert "fragment" not in data


def test_encoded_fragment_preserved_verbatim(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    encoded_fragment = "compositeQuery=%7B%22queryType%22%3A%22builder%22%7D"

    create_resp = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": f"/logs/logs-explorer#{encoded_fragment}"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert create_resp.status_code == HTTPStatus.CREATED, create_resp.text
    snip_id = create_resp.json()["data"]["id"]

    get_resp = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{snip_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert get_resp.status_code == HTTPStatus.OK, get_resp.text
    data = get_resp.json()["data"]
    assert data["fragment"] == encoded_fragment
    assert "query" not in data


def test_resolve_updates_last_seen_at(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    create_resp = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": "/metrics-explorer?tab=summary"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert create_resp.status_code == HTTPStatus.CREATED, create_resp.text
    snip_id = create_resp.json()["data"]["id"]

    first_get = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{snip_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert first_get.status_code == HTTPStatus.OK, first_get.text
    first_data = first_get.json()["data"]

    time.sleep(1.1)

    second_get = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{snip_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert second_get.status_code == HTTPStatus.OK, second_get.text
    second_data = second_get.json()["data"]
    assert second_data["lastSeenAt"] > first_data["lastSeenAt"]
    assert second_data["createdAt"] == first_data["createdAt"]


@pytest.mark.parametrize(
    ("payload", "expected_code"),
    [
        pytest.param({"url": ""}, "snip_invalid_url", id="empty_url"),
        pytest.param({"url": "https://evil.example/logs"}, "snip_invalid_url", id="external_url"),
        pytest.param({"url": "//evil.example/logs"}, "snip_invalid_url", id="protocol_relative"),
        pytest.param({"url": "/logs/../../etc/passwd"}, "snip_invalid_url", id="path_traversal"),
        pytest.param({"url": "/api/v1/users"}, "snip_invalid_url", id="disallowed_api_prefix"),
        pytest.param({"url": "/s/existing-snip"}, "snip_invalid_url", id="disallowed_snip_prefix"),
        pytest.param({"url": "/login?next=/"}, "snip_invalid_url", id="disallowed_login_prefix"),
        pytest.param({"url": "/logs\\evil"}, "snip_invalid_url", id="backslash"),
        pytest.param({"url": "/logs explorer"}, "snip_invalid_url", id="unencoded_space"),
        pytest.param({"url": "/logs/logs-explorer", "extra": True}, None, id="unknown_field"),
        pytest.param({"url": "/logs#" + ("a" * 65536)}, "snip_payload_too_large", id="oversized_payload"),
    ],
)
def test_create_rejects_invalid_inputs(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    payload: dict,
    expected_code: str | None,
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    resp = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json=payload,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert resp.status_code == HTTPStatus.BAD_REQUEST, resp.text
    if expected_code is not None:
        assert resp.json()["error"]["code"] == expected_code


def test_get_malformed_and_missing_id(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    bad_resp = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/not-a-uuid"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert bad_resp.status_code == HTTPStatus.BAD_REQUEST, bad_resp.text

    missing_resp = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{uuid.uuid4()}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert missing_resp.status_code == HTTPStatus.NOT_FOUND, missing_resp.text
    assert missing_resp.json()["error"]["code"] == "snip_not_found"


def test_cross_org_isolation(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    other_org_id = str(uuid.uuid4())
    other_snip_id = str(uuid.uuid4())
    target_path = "/logs/cross-org-isolation"
    content_hash = hashlib.sha256(f"user\x00{target_path}\x00\x00".encode()).hexdigest()
    now = datetime.now(UTC)

    with signoz.sqlstore.conn.begin() as conn:
        conn.execute(
            sql.text("INSERT INTO organizations (id, name, alias, key, display_name, created_at, updated_at) VALUES (:id, :name, :alias, :key, :display_name, :created_at, :updated_at)"),
            {
                "id": other_org_id,
                "name": f"other-org-{other_org_id[:8]}",
                "alias": f"other-{other_org_id[:8]}",
                "key": 999999,
                "display_name": "Other Org",
                "created_at": now,
                "updated_at": now,
            },
        )
        conn.execute(
            sql.text("INSERT INTO snip (id, org_id, source, content_hash, path, query, fragment, last_seen_at, created_at, updated_at) VALUES (:id, :org_id, :source, :content_hash, :path, NULL, NULL, :last_seen_at, :created_at, :updated_at)"),
            {
                "id": other_snip_id,
                "org_id": other_org_id,
                "source": "user",
                "content_hash": content_hash,
                "path": target_path,
                "last_seen_at": now,
                "created_at": now,
                "updated_at": now,
            },
        )

    get_resp = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{other_snip_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert get_resp.status_code == HTTPStatus.NOT_FOUND, get_resp.text
    assert get_resp.json()["error"]["code"] == "snip_not_found"

    create_resp = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": target_path},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert create_resp.status_code == HTTPStatus.CREATED, create_resp.text
    assert create_resp.json()["data"]["id"] != other_snip_id
