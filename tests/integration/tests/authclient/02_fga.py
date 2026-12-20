from collections.abc import Callable
from http import HTTPStatus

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
_EDITOR_PASSWORD = "password123Z$"
_VIEWER_EMAIL = "viewer+authclientfga@integration.test"
_VIEWER_PASSWORD = "password123Z$"
_ACTOR_EMAIL = "customrole+authclientfga@integration.test"
_ACTOR_PASSWORD = "password123Z$"
_ACTOR_ROLE_NAME = "auth-client-fga-reader"
_TARGET_NAME = "auth-client-fga-target"


def test_apply_license(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)


def test_admin_can_crud(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "auth-client-fga-admin",
            "displayName": "Admin CRUD",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    auth_client_id = response.json()["data"]["id"]

    response = requests.get(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert auth_client_id in {client["id"] for client in response.json()["data"]}

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"displayName": "Updated by admin"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text


def test_setup_managed_role_users_and_target(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    for email, role, password, name in (
        (_EDITOR_EMAIL, "signoz-editor", _EDITOR_PASSWORD, "Auth client FGA editor"),
        (_VIEWER_EMAIL, "signoz-viewer", _VIEWER_PASSWORD, "Auth client FGA viewer"),
    ):
        create_active_user(signoz, token, email=email, role=role, password=password, name=name)

    create_auth_client(signoz, token, _TARGET_NAME)


def test_editor_and_viewer_forbidden(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    auth_client_id = find_auth_client_by_name(signoz, admin_token, _TARGET_NAME)["id"]

    for email, password in ((_EDITOR_EMAIL, _EDITOR_PASSWORD), (_VIEWER_EMAIL, _VIEWER_PASSWORD)):
        token = get_token(email, password)

        response = requests.get(
            signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.FORBIDDEN, f"{email} list: {response.text}"

        response = requests.get(
            signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.FORBIDDEN, f"{email} get: {response.text}"

        response = requests.post(
            signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
            json={
                "name": "auth-client-fga-forbidden-create",
                "displayName": "Forbidden create",
                "redirectUris": ["https://example.com/callback"],
                "grantTypes": ["authorization_code"],
            },
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.FORBIDDEN, f"{email} create: {response.text}"

        response = requests.put(
            signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
            json={"displayName": "Forbidden update"},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.FORBIDDEN, f"{email} update: {response.text}"

        response = requests.delete(
            signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.FORBIDDEN, f"{email} delete: {response.text}"


def test_setup_custom_role_and_user(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    create_role(
        admin_token,
        _ACTOR_ROLE_NAME,
        [
            transaction_group("read", "metaresource", "auth-client", ["*"]),
            transaction_group("list", "metaresource", "auth-client", ["*"]),
        ],
    )
    user_id = create_active_user(
        signoz,
        admin_token,
        email=_ACTOR_EMAIL,
        role="signoz-viewer",
        password=_ACTOR_PASSWORD,
        name="Auth client FGA custom role user",
    )
    change_user_role(signoz, admin_token, user_id, "signoz-viewer", _ACTOR_ROLE_NAME)


def test_custom_role_can_read_and_list_only(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    auth_client_id = find_auth_client_by_name(signoz, admin_token, _TARGET_NAME)["id"]
    token = get_token(_ACTOR_EMAIL, _ACTOR_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert auth_client_id in {client["id"] for client in response.json()["data"]}

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text

    response = requests.post(
        signoz.self.host_configs["8080"].get(AUTH_CLIENT_BASE),
        json={
            "name": "auth-client-fga-custom-create",
            "displayName": "Custom role forbidden create",
            "redirectUris": ["https://example.com/callback"],
            "grantTypes": ["authorization_code"],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FORBIDDEN, response.text

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        json={"displayName": "Custom role forbidden update"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FORBIDDEN, response.text

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{AUTH_CLIENT_BASE}/{auth_client_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FORBIDDEN, response.text


def test_cleanup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    auth_client_id = find_auth_client_by_name(signoz, token, _TARGET_NAME)["id"]
    delete_auth_client(signoz, token, auth_client_id)

    for email in (_EDITOR_EMAIL, _VIEWER_EMAIL, _ACTOR_EMAIL):
        user_id = find_user_by_email(signoz, token, email)["id"]
        response = requests.delete(
            signoz.self.host_configs["8080"].get(f"/api/v2/users/{user_id}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.NO_CONTENT, f"delete {email}: {response.text}"

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"/api/v1/roles/{find_role_by_name(signoz, token, _ACTOR_ROLE_NAME)}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
