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
    find_user_by_email,
)
from fixtures.authclient import AUTH_CLIENT_BASE, create_auth_client, delete_auth_client, find_auth_client_by_name
from fixtures.role import find_role_by_name, transaction_group

_EDITOR_EMAIL = "editor+authclientfga@integration.test"
_VIEWER_EMAIL = "viewer+authclientfga@integration.test"
_CUSTOM_ROLE_EMAIL = "customrole+authclientfga@integration.test"
_PASSWORD = "password123Z$"
_CUSTOM_ROLE_NAME = "auth-client-fga-reader"
_TARGET_NAME = "auth-client-fga-target"
_OTHER_NAME = "auth-client-fga-other"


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
    create_role: Callable[..., str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    target_id = create_auth_client(signoz, token, _TARGET_NAME)
    create_auth_client(signoz, token, _OTHER_NAME)

    create_active_user(signoz, token, email=_EDITOR_EMAIL, role="signoz-editor", password=_PASSWORD, name="Auth client FGA editor")
    create_active_user(signoz, token, email=_VIEWER_EMAIL, role="signoz-viewer", password=_PASSWORD, name="Auth client FGA viewer")

    create_role(
        token,
        _CUSTOM_ROLE_NAME,
        [
            transaction_group("read", "metaresource", "auth-client", [target_id]),
            transaction_group("list", "metaresource", "auth-client", ["*"]),
        ],
    )
    user_id = create_active_user(signoz, token, email=_CUSTOM_ROLE_EMAIL, role="signoz-viewer", password=_PASSWORD, name="Auth client FGA custom role")
    change_user_role(signoz, token, user_id, "signoz-viewer", _CUSTOM_ROLE_NAME)


@pytest.mark.parametrize("email", [pytest.param(_EDITOR_EMAIL, id="editor"), pytest.param(_VIEWER_EMAIL, id="viewer")])
def test_managed_role_forbidden(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    email: str,
) -> None:
    auth_client_id = find_auth_client_by_name(signoz, get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD), _TARGET_NAME)["id"]
    token = get_token(email, _PASSWORD)

    response = requests.get(signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE), headers={"Authorization": f"Bearer {token}"}, timeout=5)
    assert response.status_code == HTTPStatus.FORBIDDEN, f"list: {response.text}"

    response = requests.get(signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=5)
    assert response.status_code == HTTPStatus.FORBIDDEN, f"get: {response.text}"

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "auth-client-fga-forbidden",
            "displayName": "Forbidden",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FORBIDDEN, f"create: {response.text}"

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"displayName": "Forbidden"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FORBIDDEN, f"update: {response.text}"

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=5)
    assert response.status_code == HTTPStatus.FORBIDDEN, f"delete: {response.text}"


def test_custom_role_reads_granted_only(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    target_id = find_auth_client_by_name(signoz, admin_token, _TARGET_NAME)["id"]
    other_id = find_auth_client_by_name(signoz, admin_token, _OTHER_NAME)["id"]
    token = get_token(_CUSTOM_ROLE_EMAIL, _PASSWORD)

    response = requests.get(signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE), headers={"Authorization": f"Bearer {token}"}, timeout=5)
    assert response.status_code == HTTPStatus.OK, f"list: {response.text}"
    assert {target_id, other_id} <= {client["id"] for client in response.json()["data"]["authClients"]}

    response = requests.get(signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{target_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=5)
    assert response.status_code == HTTPStatus.OK, f"get granted: {response.text}"

    response = requests.get(signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{other_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=5)
    assert response.status_code == HTTPStatus.FORBIDDEN, f"get other: {response.text}"

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "auth-client-fga-forbidden",
            "displayName": "Forbidden",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FORBIDDEN, f"create: {response.text}"

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{target_id}"),
        json={"displayName": "Forbidden"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FORBIDDEN, f"update: {response.text}"

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{target_id}"), headers={"Authorization": f"Bearer {token}"}, timeout=5)
    assert response.status_code == HTTPStatus.FORBIDDEN, f"delete: {response.text}"


def test_cleanup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    for name in (_TARGET_NAME, _OTHER_NAME):
        delete_auth_client(signoz, token, find_auth_client_by_name(signoz, token, name)["id"])

    for email in (_EDITOR_EMAIL, _VIEWER_EMAIL, _CUSTOM_ROLE_EMAIL):
        response = requests.delete(
            signoz.self.host_configs["8080"].get(f"/api/v2/users/{find_user_by_email(signoz, token, email)['id']}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.NO_CONTENT, f"delete {email}: {response.text}"

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"/api/v1/roles/{find_role_by_name(signoz, token, _CUSTOM_ROLE_NAME)}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
