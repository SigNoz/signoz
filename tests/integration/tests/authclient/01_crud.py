import re
from collections.abc import Callable
from http import HTTPStatus
from uuid import uuid4

import pytest
import requests
from wiremock.resources.mappings import Mapping

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, add_license, find_user_by_email
from fixtures.authclient import (
    AUTH_CLIENT_BASE,
    AUTH_CLIENT_DOMAIN,
    MCP_URL,
    create_auth_client,
    delete_auth_client,
    find_auth_client_by_name,
    get_auth_client,
)


def test_create_update_delete_without_license(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    auth_client_id = str(uuid4())

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "without-license",
            "displayName": "Without license",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.UNAVAILABLE_FOR_LEGAL_REASONS, f"create: {response.text}"

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"displayName": "Without license"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.UNAVAILABLE_FOR_LEGAL_REASONS, f"update: {response.text}"

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.UNAVAILABLE_FOR_LEGAL_REASONS, f"delete: {response.text}"


def test_apply_license(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)


def test_create_get_list_update_delete(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    org_id = find_user_by_email(signoz, token, USER_ADMIN_EMAIL)["orgId"]
    redirect_uris = ["https://example.com/callback", "http://127.0.0.1:3000/callback"]
    grant_types = ["authorization_code", "refresh_token"]
    auth_client_id = create_auth_client(signoz, token, "roundtrip", display_name="Roundtrip", redirect_uris=redirect_uris, grant_types=grant_types)

    client = get_auth_client(signoz, token, auth_client_id)
    assert client["id"] == auth_client_id
    assert client["type"] == "custom"
    assert client["name"] == "roundtrip"
    assert client["displayName"] == "Roundtrip"
    assert client["redirectUris"] == redirect_uris
    assert client["grantTypes"] == grant_types
    assert client["consentRequired"] is True
    assert client["enabled"] is True
    assert client["orgId"] == org_id
    assert re.fullmatch(rf"{org_id.replace('-', '')}-roundtrip-[0-9a-f]{{16}}\.{re.escape(AUTH_CLIENT_DOMAIN)}", client["clientId"])

    response = requests.get(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert auth_client_id in {item["id"] for item in response.json()["data"]["authClients"]}

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={
            "displayName": "Roundtrip updated",
            "redirectUris": ["https://updated.example.com/callback"],
            "grantTypes": ["refresh_token"],
            "enabled": False,
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    updated = get_auth_client(signoz, token, auth_client_id)
    assert updated["displayName"] == "Roundtrip updated"
    assert updated["redirectUris"] == ["https://updated.example.com/callback"]
    assert updated["grantTypes"] == ["refresh_token"]
    assert updated["enabled"] is False
    assert updated["name"] == client["name"]
    assert updated["clientId"] == client["clientId"]

    delete_auth_client(signoz, token, auth_client_id)

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NOT_FOUND, response.text
    assert response.json()["error"]["code"] == "auth_client_not_found"


def test_managed_auth_client_cannot_be_modified(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    client = get_auth_client(signoz, token, find_auth_client_by_name(signoz, token, "signoz-mcp")["id"])
    assert client["type"] == "managed"
    assert client["clientId"] == f"signoz-mcp.{AUTH_CLIENT_DOMAIN}"
    assert client["redirectUris"] == [f"{MCP_URL}/oauth/callback"]

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{client['id']}"),
        json={"enabled": False},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, f"update: {response.text}"
    assert response.json()["error"]["code"] == "auth_client_invalid_input"

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{client['id']}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, f"delete: {response.text}"
    assert response.json()["error"]["code"] == "auth_client_invalid_input"

    assert get_auth_client(signoz, token, client["id"]) == client


def test_duplicate_name_conflict(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    auth_client_id = create_auth_client(signoz, token, "duplicate-name")

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "duplicate-name",
            "displayName": "Duplicate name",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CONFLICT, response.text
    assert response.json()["error"]["code"] == "auth_client_already_exists"

    delete_auth_client(signoz, token, auth_client_id)


@pytest.mark.parametrize(
    "redirect_uris",
    [
        pytest.param([], id="empty"),
        pytest.param(["https://example.com/callback", "https://example.com/callback"], id="duplicate"),
        pytest.param(["/callback"], id="relative"),
        pytest.param(["https://:8443/callback"], id="no_host"),
        pytest.param(["http://example.com/callback"], id="http_non_loopback"),
        pytest.param(["https://example.com/callback#fragment"], id="fragment"),
    ],
)
def test_invalid_redirect_uris_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    redirect_uris: list[str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "invalid-redirect-uris",
            "displayName": "Invalid redirect URIs",
            "redirectUris": redirect_uris,
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, f"create: {response.text}"
    assert response.json()["error"]["code"] == "auth_client_invalid_input"

    auth_client_id = create_auth_client(signoz, token, "invalid-redirect-uris")
    client = get_auth_client(signoz, token, auth_client_id)

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"displayName": "Updated", "redirectUris": redirect_uris},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, f"update: {response.text}"
    assert response.json()["error"]["code"] == "auth_client_invalid_input"
    assert get_auth_client(signoz, token, auth_client_id) == client

    delete_auth_client(signoz, token, auth_client_id)
