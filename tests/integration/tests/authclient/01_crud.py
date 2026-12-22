import re
from collections.abc import Callable
from http import HTTPStatus
from uuid import uuid4

import requests
from wiremock.resources.mappings import Mapping

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, add_license, find_user_by_email
from fixtures.authclient import (
    AUTH_CLIENT_BASE,
    AUTH_CLIENT_DOMAIN,
    create_auth_client,
    delete_auth_client,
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


def test_server_controlled_fields_ignored(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    org_id = find_user_by_email(signoz, token, USER_ADMIN_EMAIL)["orgId"]
    spoofed = {
        "type": "managed",
        "clientId": "spoofed.example.com",
        "orgId": "00000000-0000-0000-0000-000000000000",
        "consentRequired": False,
    }

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "server-controlled",
            "displayName": "Server controlled",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
            **spoofed,
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    auth_client_id = response.json()["data"]["id"]

    created = get_auth_client(signoz, token, auth_client_id)
    assert created["type"] == "custom"
    assert created["clientId"] != spoofed["clientId"]
    assert created["orgId"] == org_id
    assert created["consentRequired"] is True

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json=spoofed,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    updated = get_auth_client(signoz, token, auth_client_id)
    assert updated["type"] == created["type"]
    assert updated["clientId"] == created["clientId"]
    assert updated["orgId"] == created["orgId"]
    assert updated["consentRequired"] is True

    delete_auth_client(signoz, token, auth_client_id)


def test_create_invalid_input_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "signoz-reserved",
            "displayName": "Reserved name",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "auth_client_invalid_input"


def test_update_invalid_input_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    auth_client_id = create_auth_client(signoz, token, "update-invalid", grant_types=["authorization_code"])

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"grantTypes": []},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "auth_client_invalid_input"
    assert get_auth_client(signoz, token, auth_client_id)["grantTypes"] == ["authorization_code"]

    delete_auth_client(signoz, token, auth_client_id)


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
