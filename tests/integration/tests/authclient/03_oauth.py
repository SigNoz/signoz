from collections.abc import Callable
from http import HTTPStatus
from urllib.parse import parse_qs, urlparse

import pytest
import requests
from wiremock.resources.mappings import Mapping

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, add_license
from fixtures.authclient import AUTH_CLIENT_BASE, AUTH_CLIENT_DOMAIN, create_auth_client, delete_auth_client, find_auth_client_by_name, get_auth_client
from fixtures.oauth import create_auth_code, create_auth_request, new_pkce_pair

_EXTERNAL_URL = "http://localhost:8080"
_REDIRECT_URI = "https://example.com/callback"
_CLIENT_NAME = "oauth-client"
_NO_REFRESH_CLIENT_NAME = "oauth-no-refresh"
_NO_CODE_CLIENT_NAME = "oauth-no-code"
_DISABLED_CLIENT_NAME = "oauth-disabled"


def test_apply_license(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)


def test_setup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    create_auth_client(signoz, token, _CLIENT_NAME, display_name="OAuth client", redirect_uris=[_REDIRECT_URI], grant_types=["authorization_code", "refresh_token"])
    create_auth_client(signoz, token, _NO_REFRESH_CLIENT_NAME, redirect_uris=[_REDIRECT_URI], grant_types=["authorization_code"])
    create_auth_client(signoz, token, _NO_CODE_CLIENT_NAME, redirect_uris=[_REDIRECT_URI], grant_types=["refresh_token"])

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": _DISABLED_CLIENT_NAME,
            "displayName": "OAuth disabled",
            "redirectUris": [_REDIRECT_URI],
            "grantTypes": ["authorization_code", "refresh_token"],
            "enabled": False,
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text


def test_server_metadata(signoz: types.SigNoz) -> None:
    response = requests.get(signoz.self.host_configs["8080"].get("/.well-known/oauth-authorization-server"), timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json() == {
        "issuer": _EXTERNAL_URL,
        "authorization_endpoint": f"{_EXTERNAL_URL}/oauth/authorize",
        "token_endpoint": f"{_EXTERNAL_URL}/oauth/token",
        "revocation_endpoint": f"{_EXTERNAL_URL}/oauth/revoke",
        "response_types_supported": ["code"],
        "grant_types_supported": ["authorization_code", "refresh_token"],
        "code_challenge_methods_supported": ["S256"],
        "token_endpoint_auth_methods_supported": ["none"],
        "revocation_endpoint_auth_methods_supported": ["none"],
    }


def test_authorization_code_flow(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    client_id = get_auth_client(signoz, token, find_auth_client_by_name(signoz, token, _CLIENT_NAME)["id"])["clientId"]
    verifier, challenge = new_pkce_pair()

    response = requests.get(
        signoz.self.host_configs["8080"].get("/oauth/authorize"),
        params={
            "response_type": "code",
            "client_id": client_id,
            "redirect_uri": _REDIRECT_URI,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "state": "flow-state",
        },
        allow_redirects=False,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FOUND, response.text
    consent_url = urlparse(response.headers["Location"])
    assert f"{consent_url.scheme}://{consent_url.netloc}{consent_url.path}" == f"{_EXTERNAL_URL}/oauth/consent"
    auth_request_id = parse_qs(consent_url.query)["req"][0]

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"/api/v1/auth_requests/{auth_request_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["id"] == auth_request_id
    assert response.json()["data"]["authClient"] == {"displayName": "OAuth client", "type": "custom", "consentRequired": True}

    response = requests.post(
        signoz.self.host_configs["8080"].get(f"/api/v1/auth_requests/{auth_request_id}/codes"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    redirect_url = urlparse(response.json()["data"]["redirectURL"])
    assert f"{redirect_url.scheme}://{redirect_url.netloc}{redirect_url.path}" == _REDIRECT_URI
    assert parse_qs(redirect_url.query)["state"] == ["flow-state"]
    code = parse_qs(redirect_url.query)["code"][0]

    exchange = {"grant_type": "authorization_code", "code": code, "code_verifier": verifier, "redirect_uri": _REDIRECT_URI, "client_id": client_id}
    response = requests.post(signoz.self.host_configs["8080"].get("/oauth/token"), data=exchange, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.headers["Cache-Control"] == "no-store"
    issued = response.json()
    assert issued["token_type"] == "Bearer"
    assert issued["expires_in"] > 0

    response = requests.get(signoz.self.host_configs["8080"].get("/api/v2/users/me"), headers={"Authorization": f"Bearer {issued['access_token']}"}, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["email"] == USER_ADMIN_EMAIL

    response = requests.post(signoz.self.host_configs["8080"].get("/oauth/token"), data=exchange, timeout=5)
    assert response.status_code == HTTPStatus.BAD_REQUEST, f"code replay: {response.text}"
    assert response.json()["error"] == "invalid_grant"

    response = requests.post(
        signoz.self.host_configs["8080"].get("/oauth/token"),
        data={"grant_type": "refresh_token", "refresh_token": issued["refresh_token"], "client_id": client_id},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    rotated = response.json()
    assert rotated["access_token"] != issued["access_token"]
    assert rotated["refresh_token"] != issued["refresh_token"]

    response = requests.post(
        signoz.self.host_configs["8080"].get("/oauth/revoke"),
        data={"token": rotated["refresh_token"], "token_type_hint": "refresh_token", "client_id": client_id},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text

    response = requests.post(
        signoz.self.host_configs["8080"].get("/oauth/token"),
        data={"grant_type": "refresh_token", "refresh_token": rotated["refresh_token"], "client_id": client_id},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, f"refresh after revoke: {response.text}"
    assert response.json()["error"] == "invalid_grant"

    response = requests.get(signoz.self.host_configs["8080"].get("/api/v2/users/me"), headers={"Authorization": f"Bearer {rotated['access_token']}"}, timeout=5)
    assert response.status_code == HTTPStatus.UNAUTHORIZED, f"access after revoke: {response.text}"


def test_deny_auth_request(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    client_id = get_auth_client(signoz, token, find_auth_client_by_name(signoz, token, _CLIENT_NAME)["id"])["clientId"]
    auth_request_id = create_auth_request(signoz, client_id, _REDIRECT_URI, new_pkce_pair()[1], state="deny-state")

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"/api/v1/auth_requests/{auth_request_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    redirect_url = urlparse(response.json()["data"]["redirectURL"])
    assert f"{redirect_url.scheme}://{redirect_url.netloc}{redirect_url.path}" == _REDIRECT_URI
    assert parse_qs(redirect_url.query) == {"error": ["access_denied"], "state": ["deny-state"]}

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"/api/v1/auth_requests/{auth_request_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NOT_FOUND, f"get after deny: {response.text}"
    assert response.json()["error"]["code"] == "auth_request_not_found"

    response = requests.post(
        signoz.self.host_configs["8080"].get(f"/api/v1/auth_requests/{auth_request_id}/codes"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NOT_FOUND, f"approve after deny: {response.text}"
    assert response.json()["error"]["code"] == "auth_request_not_found"


@pytest.mark.parametrize(
    ("client_name", "redirect_uri"),
    [
        pytest.param(None, _REDIRECT_URI, id="unknown_client"),
        pytest.param(_CLIENT_NAME, "https://example.com/other", id="unregistered_redirect_uri"),
        pytest.param(_DISABLED_CLIENT_NAME, _REDIRECT_URI, id="disabled_client"),
    ],
)
def test_authorize_rejected_without_redirect(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    client_name: str | None,
    redirect_uri: str,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    client_id = get_auth_client(signoz, token, find_auth_client_by_name(signoz, token, client_name)["id"])["clientId"] if client_name else f"unknown.{AUTH_CLIENT_DOMAIN}"

    response = requests.get(
        signoz.self.host_configs["8080"].get("/oauth/authorize"),
        params={
            "response_type": "code",
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "code_challenge": new_pkce_pair()[1],
            "code_challenge_method": "S256",
        },
        allow_redirects=False,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"] == "invalid_request"


@pytest.mark.parametrize(
    ("client_name", "overrides", "expected_error"),
    [
        pytest.param(_CLIENT_NAME, {"response_type": ""}, "invalid_request", id="missing_response_type"),
        pytest.param(_CLIENT_NAME, {"response_type": "token"}, "unsupported_response_type", id="token_response_type"),
        pytest.param(_CLIENT_NAME, {"code_challenge_method": "plain"}, "invalid_request", id="plain_challenge_method"),
        pytest.param(_CLIENT_NAME, {"code_challenge": "short"}, "invalid_request", id="short_code_challenge"),
        pytest.param(_NO_CODE_CLIENT_NAME, {}, "unauthorized_client", id="client_without_authorization_code"),
    ],
)
def test_authorize_error_redirects(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    client_name: str,
    overrides: dict[str, str],
    expected_error: str,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    client_id = get_auth_client(signoz, token, find_auth_client_by_name(signoz, token, client_name)["id"])["clientId"]

    response = requests.get(
        signoz.self.host_configs["8080"].get("/oauth/authorize"),
        params={
            "response_type": "code",
            "client_id": client_id,
            "redirect_uri": _REDIRECT_URI,
            "code_challenge": new_pkce_pair()[1],
            "code_challenge_method": "S256",
            "state": "error-state",
            **overrides,
        },
        allow_redirects=False,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FOUND, response.text
    redirect_url = urlparse(response.headers["Location"])
    assert f"{redirect_url.scheme}://{redirect_url.netloc}{redirect_url.path}" == _REDIRECT_URI
    assert parse_qs(redirect_url.query)["error"] == [expected_error]
    assert parse_qs(redirect_url.query)["state"] == ["error-state"]


@pytest.mark.parametrize(
    "mismatch",
    [
        pytest.param("code_verifier", id="code_verifier"),
        pytest.param("redirect_uri", id="redirect_uri"),
        pytest.param("client_id", id="client_id"),
    ],
)
def test_token_exchange_mismatch_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    mismatch: str,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    client_id = get_auth_client(signoz, token, find_auth_client_by_name(signoz, token, _CLIENT_NAME)["id"])["clientId"]
    other_client_id = get_auth_client(signoz, token, find_auth_client_by_name(signoz, token, _NO_REFRESH_CLIENT_NAME)["id"])["clientId"]
    verifier, challenge = new_pkce_pair()
    code = create_auth_code(signoz, token, create_auth_request(signoz, client_id, _REDIRECT_URI, challenge))

    exchange = {"grant_type": "authorization_code", "code": code, "code_verifier": verifier, "redirect_uri": _REDIRECT_URI, "client_id": client_id}
    exchange[mismatch] = {"code_verifier": new_pkce_pair()[0], "redirect_uri": "https://example.com/other", "client_id": other_client_id}[mismatch]

    response = requests.post(signoz.self.host_configs["8080"].get("/oauth/token"), data=exchange, timeout=5)
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"] == "invalid_grant"


@pytest.mark.parametrize(
    ("form", "expected_status", "expected_error"),
    [
        pytest.param({}, HTTPStatus.BAD_REQUEST, "invalid_request", id="missing_grant_type"),
        pytest.param({"grant_type": "password"}, HTTPStatus.BAD_REQUEST, "unsupported_grant_type", id="unsupported_grant_type"),
        pytest.param({"grant_type": "authorization_code", "code": "code", "redirect_uri": _REDIRECT_URI, "client_id": "client"}, HTTPStatus.BAD_REQUEST, "invalid_request", id="missing_code_verifier"),
        pytest.param({"grant_type": "refresh_token", "client_id": "client"}, HTTPStatus.BAD_REQUEST, "invalid_request", id="missing_refresh_token"),
        pytest.param(
            {"grant_type": "authorization_code", "code": "unknown", "code_verifier": "verifier", "redirect_uri": _REDIRECT_URI, "client_id": "client"},
            HTTPStatus.BAD_REQUEST,
            "invalid_grant",
            id="unknown_code",
        ),
    ],
)
def test_token_request_rejected(
    signoz: types.SigNoz,
    form: dict[str, str],
    expected_status: HTTPStatus,
    expected_error: str,
) -> None:
    response = requests.post(signoz.self.host_configs["8080"].get("/oauth/token"), data=form, timeout=5)
    assert response.status_code == expected_status, response.text
    assert response.headers["Cache-Control"] == "no-store"
    assert response.json()["error"] == expected_error


@pytest.mark.parametrize(
    ("client_name", "refresh_token_valid", "expected_status", "expected_error"),
    [
        pytest.param(None, True, HTTPStatus.UNAUTHORIZED, "invalid_client", id="unknown_client"),
        pytest.param(_NO_REFRESH_CLIENT_NAME, True, HTTPStatus.UNAUTHORIZED, "invalid_client", id="client_without_refresh_token"),
        pytest.param(_DISABLED_CLIENT_NAME, True, HTTPStatus.UNAUTHORIZED, "invalid_client", id="disabled_client"),
        pytest.param(_CLIENT_NAME, False, HTTPStatus.BAD_REQUEST, "invalid_grant", id="unknown_refresh_token"),
    ],
)
def test_refresh_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    get_tokens: Callable[[str, str], tuple[str, str]],
    client_name: str | None,
    refresh_token_valid: bool,
    expected_status: HTTPStatus,
    expected_error: str,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    client_id = get_auth_client(signoz, token, find_auth_client_by_name(signoz, token, client_name)["id"])["clientId"] if client_name else f"unknown.{AUTH_CLIENT_DOMAIN}"
    refresh_token = get_tokens(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)[1] if refresh_token_valid else "unknown"

    response = requests.post(
        signoz.self.host_configs["8080"].get("/oauth/token"),
        data={"grant_type": "refresh_token", "refresh_token": refresh_token, "client_id": client_id},
        timeout=5,
    )
    assert response.status_code == expected_status, response.text
    assert response.json()["error"] == expected_error


def test_revoke_access_token(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_tokens: Callable[[str, str], tuple[str, str]],
) -> None:
    access_token, _ = get_tokens(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(signoz.self.host_configs["8080"].get("/oauth/revoke"), data={"token": access_token}, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text

    response = requests.get(signoz.self.host_configs["8080"].get("/api/v2/users/me"), headers={"Authorization": f"Bearer {access_token}"}, timeout=5)
    assert response.status_code == HTTPStatus.UNAUTHORIZED, response.text

    response = requests.post(signoz.self.host_configs["8080"].get("/oauth/revoke"), data={"token": access_token}, timeout=5)
    assert response.status_code == HTTPStatus.OK, f"revoke again: {response.text}"

    response = requests.post(signoz.self.host_configs["8080"].get("/oauth/revoke"), data={}, timeout=5)
    assert response.status_code == HTTPStatus.BAD_REQUEST, f"missing token: {response.text}"
    assert response.json()["error"] == "invalid_request"


def test_cleanup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    for name in (_CLIENT_NAME, _NO_REFRESH_CLIENT_NAME, _NO_CODE_CLIENT_NAME, _DISABLED_CLIENT_NAME):
        delete_auth_client(signoz, token, find_auth_client_by_name(signoz, token, name)["id"])
