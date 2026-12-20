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
    DEFAULT_DOMAIN,
    create_auth_client,
    delete_auth_client,
    get_auth_client,
)

_MAX_LENGTH_REDIRECT_URI = f"https://example.com/{'a' * (2048 - len('https://example.com/'))}"
_OVER_LENGTH_REDIRECT_URI = f"https://example.com/{'a' * (2049 - len('https://example.com/'))}"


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
    assert response.status_code == HTTPStatus.UNAVAILABLE_FOR_LEGAL_REASONS, f"create without license: {response.text}"

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"displayName": "Without license"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.UNAVAILABLE_FOR_LEGAL_REASONS, f"update without license: {response.text}"

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.UNAVAILABLE_FOR_LEGAL_REASONS, f"delete without license: {response.text}"


def test_apply_license(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)


def test_create_get_list_update_delete_roundtrip(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    admin_org_id = find_user_by_email(signoz, token, USER_ADMIN_EMAIL)["orgId"]
    redirect_uris = ["https://example.com/callback", "http://127.0.0.1:3000/callback"]
    grant_types = ["authorization_code", "refresh_token"]
    auth_client_id = create_auth_client(
        signoz,
        token,
        "crud-roundtrip",
        display_name="CRUD roundtrip",
        redirect_uris=redirect_uris,
        grant_types=grant_types,
    )

    client = get_auth_client(signoz, token, auth_client_id)
    assert client["id"] == auth_client_id
    assert client["type"] == "custom"
    assert client["name"] == "crud-roundtrip"
    assert client["displayName"] == "CRUD roundtrip"
    assert client["redirectUris"] == redirect_uris
    assert client["grantTypes"] == grant_types
    assert client["consentRequired"] is True
    assert client["orgId"] == admin_org_id
    original_client_id = client["clientId"]

    response = requests.get(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert auth_client_id in {item["id"] for item in response.json()["data"]["authClients"]}

    updated_redirect_uris = ["https://updated.example.com/callback"]
    updated_grant_types = ["refresh_token"]
    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"displayName": "Updated CRUD roundtrip", "redirectUris": updated_redirect_uris, "grantTypes": updated_grant_types},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    client = get_auth_client(signoz, token, auth_client_id)
    assert client["displayName"] == "Updated CRUD roundtrip"
    assert client["redirectUris"] == updated_redirect_uris
    assert client["grantTypes"] == updated_grant_types
    assert client["clientId"] == original_client_id
    assert client["type"] == "custom"
    assert client["orgId"] == admin_org_id
    assert client["consentRequired"] is True

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NOT_FOUND, response.text

    response = requests.get(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert auth_client_id not in {item["id"] for item in response.json()["data"]["authClients"]}


def test_client_id_format_and_immutability(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    admin_org_id = find_user_by_email(signoz, token, USER_ADMIN_EMAIL)["orgId"]
    name = "client-id-format"
    auth_client_id = create_auth_client(signoz, token, name)
    client = get_auth_client(signoz, token, auth_client_id)
    original_client_id = client["clientId"]

    assert re.fullmatch(rf"{admin_org_id.replace('-', '')}-{name}-[0-9a-f]{{16}}\.{re.escape(DEFAULT_DOMAIN)}", original_client_id)

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"displayName": "Client ID remains immutable"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    assert get_auth_client(signoz, token, auth_client_id)["clientId"] == original_client_id

    delete_auth_client(signoz, token, auth_client_id)


@pytest.mark.parametrize(
    ("field", "value"),
    [
        pytest.param("type", "managed", id="type"),
        pytest.param("clientId", "spoofed.example.com", id="client_id"),
        pytest.param("orgId", "00000000-0000-0000-0000-000000000000", id="org_id"),
    ],
)
def test_server_controlled_fields_on_create(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    field: str,
    value: str,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    admin_org_id = find_user_by_email(signoz, token, USER_ADMIN_EMAIL)["orgId"]
    name = f"server-{field.lower()}-create"

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": name,
            "displayName": "Server-controlled fields",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
            field: value,
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code in (HTTPStatus.CREATED, HTTPStatus.BAD_REQUEST), response.text

    if response.status_code == HTTPStatus.CREATED:
        auth_client_id = response.json()["data"]["id"]
        client = get_auth_client(signoz, token, auth_client_id)
        assert client["type"] == "custom"
        assert client["orgId"] == admin_org_id
        assert re.fullmatch(rf"{admin_org_id.replace('-', '')}-{name}-[0-9a-f]{{16}}\.{re.escape(DEFAULT_DOMAIN)}", client["clientId"])
        delete_auth_client(signoz, token, auth_client_id)


@pytest.mark.parametrize(
    ("field", "value"),
    [
        pytest.param("type", "managed", id="type"),
        pytest.param("clientId", "spoofed.example.com", id="client_id"),
        pytest.param("orgId", "00000000-0000-0000-0000-000000000000", id="org_id"),
    ],
)
def test_server_controlled_fields_on_update(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    field: str,
    value: str,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    auth_client_id = create_auth_client(signoz, token, f"server-{field.lower()}-update")
    original = get_auth_client(signoz, token, auth_client_id)

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={field: value},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code in (HTTPStatus.NO_CONTENT, HTTPStatus.BAD_REQUEST), response.text

    client = get_auth_client(signoz, token, auth_client_id)
    assert client["type"] == original["type"] == "custom"
    assert client["clientId"] == original["clientId"]
    assert client["orgId"] == original["orgId"]
    delete_auth_client(signoz, token, auth_client_id)


@pytest.mark.parametrize(
    "name",
    [
        pytest.param("", id="empty"),
        pytest.param("Uppercase", id="uppercase"),
        pytest.param("under_score", id="underscore"),
        pytest.param("dot.name", id="dot"),
        pytest.param("-leading-hyphen", id="leading_hyphen"),
        pytest.param("trailing-hyphen-", id="trailing_hyphen"),
        pytest.param("a" * 64, id="too_long"),
        pytest.param("spaces are invalid", id="spaces"),
        pytest.param("lens2", id="digit"),
        pytest.param("signoz-mcp", id="reserved_managed_name"),
        pytest.param("signoz-lens", id="reserved_prefix"),
        pytest.param("signozlens", id="reserved_prefix_without_hyphen"),
    ],
)
def test_invalid_or_reserved_name_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    name: str,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": name,
            "displayName": "Invalid name",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "auth_client_invalid_input"


def test_duplicate_name_in_same_org(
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


@pytest.mark.parametrize("operation", ["create", "update"])
@pytest.mark.parametrize(
    ("case", "grant_types"),
    [
        pytest.param("authorization-code", ["authorization_code"], id="authorization_code"),
        pytest.param("refresh-token", ["refresh_token"], id="refresh_token"),
        pytest.param("both", ["authorization_code", "refresh_token"], id="both"),
    ],
)
def test_valid_grant_types(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    operation: str,
    case: str,
    grant_types: list[str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    auth_client_id = create_auth_client(
        signoz,
        token,
        f"grant-{case}-{operation}",
        grant_types=grant_types if operation == "create" else ["authorization_code"],
    )

    if operation == "update":
        response = requests.put(
            signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
            json={"grantTypes": grant_types},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    assert get_auth_client(signoz, token, auth_client_id)["grantTypes"] == grant_types
    delete_auth_client(signoz, token, auth_client_id)


@pytest.mark.parametrize("operation", ["create", "update"])
@pytest.mark.parametrize(
    ("case", "grant_types"),
    [
        pytest.param("empty", [], id="empty"),
        pytest.param("client-credentials", ["client_credentials"], id="client_credentials"),
        pytest.param("password", ["authorization_code", "password"], id="password"),
    ],
)
def test_invalid_grant_types_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    operation: str,
    case: str,
    grant_types: list[str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    name = f"invalid-grant-{case}-{operation}"
    original_grant_types = ["authorization_code"]

    if operation == "update":
        auth_client_id = create_auth_client(signoz, token, name, grant_types=original_grant_types)
        response = requests.put(
            signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
            json={"grantTypes": grant_types},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
    else:
        response = requests.post(
            signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
            json={
                "name": name,
                "displayName": "Invalid grant types",
                "redirectUris": ["https://example.com/callback"],
                "grantTypes": grant_types,
            },
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "auth_client_invalid_input"
    if operation == "update":
        assert get_auth_client(signoz, token, auth_client_id)["grantTypes"] == original_grant_types
        delete_auth_client(signoz, token, auth_client_id)


@pytest.mark.parametrize(
    ("name", "enabled", "expected_enabled"),
    [
        pytest.param("enabled-omitted", None, True, id="omitted"),
        pytest.param("enabled-true", True, True, id="true"),
        pytest.param("enabled-false", False, False, id="false"),
    ],
)
def test_enabled_on_create(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    name: str,
    enabled: bool | None,
    expected_enabled: bool,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    body = {
        "name": name,
        "displayName": "Enabled on create",
        "redirectUris": ["https://example.com/callback"],
        "grantTypes": ["authorization_code"],
    }
    if enabled is not None:
        body["enabled"] = enabled

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json=body,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text

    auth_client_id = response.json()["data"]["id"]
    assert get_auth_client(signoz, token, auth_client_id)["enabled"] is expected_enabled

    delete_auth_client(signoz, token, auth_client_id)


def test_consent_required_stays_true(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "consent-create",
            "displayName": "Consent required",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
            "consentRequired": False,
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code in (HTTPStatus.CREATED, HTTPStatus.BAD_REQUEST), response.text
    if response.status_code == HTTPStatus.CREATED:
        created_id = response.json()["data"]["id"]
        assert get_auth_client(signoz, token, created_id)["consentRequired"] is True
        delete_auth_client(signoz, token, created_id)

    auth_client_id = create_auth_client(signoz, token, "consent-update")
    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"consentRequired": False},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code in (HTTPStatus.NO_CONTENT, HTTPStatus.BAD_REQUEST), response.text
    assert get_auth_client(signoz, token, auth_client_id)["consentRequired"] is True
    delete_auth_client(signoz, token, auth_client_id)


@pytest.mark.parametrize("operation", ["create", "update"])
@pytest.mark.parametrize(
    ("case", "redirect_uris"),
    [
        pytest.param("https", ["https://example.com/callback"], id="https"),
        pytest.param("maximum-length", [_MAX_LENGTH_REDIRECT_URI], id="maximum_length"),
        pytest.param("ip-four-loopback", ["http://127.0.0.1/callback"], id="ipv4_loopback"),
        pytest.param("ip-four-loopback-port", ["http://127.0.0.1:3000/callback"], id="ipv4_loopback_port"),
        pytest.param("ip-six-loopback", ["http://[::1]/callback"], id="ipv6_loopback"),
        pytest.param("ip-six-loopback-port", ["http://[::1]:3000/callback"], id="ipv6_loopback_port"),
        pytest.param(
            "maximum-count",
            [f"https://example.com/callback/{index}" for index in range(10)],
            id="maximum_count",
        ),
    ],
)
def test_valid_redirect_uris(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    operation: str,
    case: str,
    redirect_uris: list[str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    name = f"redirect-{case}-{operation}"

    if operation == "update":
        auth_client_id = create_auth_client(signoz, token, name)
        response = requests.put(
            signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
            json={"redirectUris": redirect_uris},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    else:
        response = requests.post(
            signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
            json={
                "name": name,
                "displayName": "Valid redirect URIs",
                "redirectUris": redirect_uris,
                "grantTypes": ["authorization_code"],
            },
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.CREATED, response.text
        auth_client_id = response.json()["data"]["id"]

    assert get_auth_client(signoz, token, auth_client_id)["redirectUris"] == redirect_uris
    delete_auth_client(signoz, token, auth_client_id)


@pytest.mark.parametrize("operation", ["create", "update"])
@pytest.mark.parametrize(
    ("case", "redirect_uris", "uri_in_error"),
    [
        pytest.param("empty", [], None, id="empty"),
        pytest.param(
            "too-many",
            [f"https://example.com/callback/{index}" for index in range(11)],
            None,
            id="too_many",
        ),
        pytest.param(
            "duplicates",
            ["https://example.com/callback", "https://example.com/callback"],
            "https://example.com/callback",
            id="duplicates",
        ),
        pytest.param("too-long", [_OVER_LENGTH_REDIRECT_URI], _OVER_LENGTH_REDIRECT_URI, id="too_long"),
        pytest.param("relative", ["/callback"], "/callback", id="relative"),
        pytest.param("scheme-relative", ["//example.com/callback"], "//example.com/callback", id="scheme_relative"),
        pytest.param("fragment", ["https://example.com/callback#fragment"], "https://example.com/callback#fragment", id="fragment"),
        pytest.param("user-info", ["https://user:pass@example.com/callback"], "https://user:pass@example.com/callback", id="user_info"),
        pytest.param("wildcard-host", ["https://*.example.com/callback"], "https://*.example.com/callback", id="wildcard_host"),
        pytest.param("wildcard-path", ["https://example.com/callback/*"], "https://example.com/callback/*", id="wildcard_path"),
        pytest.param("wildcard-query", ["https://example.com/callback?next=*"], "https://example.com/callback?next=*", id="wildcard_query"),
        pytest.param("http-localhost", ["http://localhost:3000/callback"], "http://localhost:3000/callback", id="http_localhost"),
        pytest.param("http-remote-host", ["http://example.com/callback"], "http://example.com/callback", id="http_remote_host"),
        pytest.param(
            "http-loopback-suffix",
            ["http://127.0.0.1.evil.com/callback"],
            "http://127.0.0.1.evil.com/callback",
            id="http_loopback_suffix",
        ),
        pytest.param(
            "http-expanded-ip-six",
            ["http://[0:0:0:0:0:0:0:1]/callback"],
            "http://[0:0:0:0:0:0:0:1]/callback",
            id="http_expanded_ipv6",
        ),
        pytest.param("private-scheme-cursor", ["cursor://callback"], "cursor://callback", id="private_scheme_cursor"),
        pytest.param("private-scheme-other", ["myapp://callback"], "myapp://callback", id="private_scheme_other"),
        pytest.param("malformed", ["https://example.com/%zz"], "https://example.com/%zz", id="malformed"),
    ],
)
def test_invalid_redirect_uris_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    operation: str,
    case: str,
    redirect_uris: list[str],
    uri_in_error: str | None,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    name = f"invalid-redirect-{case}-{operation}"
    original_redirect_uris = ["https://example.com/original"]

    if operation == "update":
        auth_client_id = create_auth_client(signoz, token, name, redirect_uris=original_redirect_uris)
        response = requests.put(
            signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
            json={"redirectUris": redirect_uris},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
    else:
        response = requests.post(
            signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
            json={
                "name": name,
                "displayName": "Invalid redirect URIs",
                "redirectUris": redirect_uris,
                "grantTypes": ["authorization_code"],
            },
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "auth_client_invalid_input"
    if uri_in_error is not None:
        assert uri_in_error in response.text
    if operation == "update":
        assert get_auth_client(signoz, token, auth_client_id)["redirectUris"] == original_redirect_uris
        delete_auth_client(signoz, token, auth_client_id)
