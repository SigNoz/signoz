import secrets
import time
from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import (
    USER_ADMIN_EMAIL,
    USER_ADMIN_PASSWORD,
    USERS_BASE,
    USERS_V3_BASE,
    create_active_user,
)
from fixtures.role import find_role_by_name


def test_list_users_v3_response_shape(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]
    assert isinstance(data["users"], list)
    assert data["total"] >= 1
    assert data["reservedKeywords"] == ["created_at", "email", "name", "status", "updated_at"]


def test_list_users_v3_filters_sort_and_pagination(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {admin_token}"}
    suffix = secrets.token_hex(4)

    alpha_email = f"z-alpha+{suffix}@integration.test"
    beta_email = f"a-beta+{suffix}@integration.test"
    gamma_email = f"m-gamma+{suffix}@integration.test"
    password = "password123Z$"

    alpha_id = create_active_user(signoz, admin_token, email=alpha_email, role="signoz-viewer", password=password, name=f"Alpha {suffix}")
    time.sleep(0.02)

    viewer_role_id = find_role_by_name(signoz, admin_token, "signoz-viewer")
    invite_resp = requests.post(
        signoz.self.host_configs["8080"].get(USERS_BASE),
        json={"email": beta_email, "displayName": f"Beta {suffix}", "userRoles": [{"id": viewer_role_id}]},
        headers=headers,
        timeout=5,
    )
    assert invite_resp.status_code == HTTPStatus.CREATED, invite_resp.text
    time.sleep(0.02)

    gamma_id = create_active_user(signoz, admin_token, email=gamma_email, role="signoz-viewer", password=password, name=f"Gamma {suffix}")
    delete_resp = requests.delete(
        signoz.self.host_configs["8080"].get(f"{USERS_BASE}/{gamma_id}"),
        headers=headers,
        timeout=5,
    )
    assert delete_resp.status_code == HTTPStatus.NO_CONTENT, delete_resp.text

    for query, expected_total in [
        (f"'{suffix}'", 3),
        (f"'{suffix.upper()}'", 3),
        (f"'alpha {suffix}'", 1),
        (f"'{suffix}' AND status = active", 1),
        (f"'{suffix}' AND status = pending_invite", 1),
        (f"'{suffix}' AND status = deleted", 1),
        (f"'{suffix}' AND status IN (active, pending_invite)", 2),
        (f"name = 'Alpha {suffix}'", 1),
        (f"email = '{beta_email}'", 1),
        (f"email CONTAINS '{suffix}' AND NOT name CONTAINS Alpha", 2),
        (f"'{suffix}' AND created_at > '2000-01-01T00:00:00Z'", 3),
        (f"'{suffix}' AND updated_at > '2000-01-01T00:00:00Z'", 3),
    ]:
        response = requests.get(
            signoz.self.host_configs["8080"].get(USERS_V3_BASE),
            params={"query": query},
            headers=headers,
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        assert response.json()["data"]["total"] == expected_total, query

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"'{suffix}'", "sort": "name", "order": "asc"},
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert [u["email"] for u in response.json()["data"]["users"]] == [alpha_email, beta_email, gamma_email]

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"'{suffix}'", "sort": "email", "order": "asc"},
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert [u["email"] for u in response.json()["data"]["users"]] == [beta_email, gamma_email, alpha_email]

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"'{suffix}'"},
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert [u["email"] for u in response.json()["data"]["users"]] == [gamma_email, beta_email, alpha_email]

    time.sleep(0.02)
    update_resp = requests.put(
        signoz.self.host_configs["8080"].get(f"{USERS_BASE}/{alpha_id}"),
        json={"displayName": f"Alpha Updated {suffix}"},
        headers=headers,
        timeout=5,
    )
    assert update_resp.status_code == HTTPStatus.NO_CONTENT, update_resp.text

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"'{suffix}'", "sort": "updated_at", "order": "desc"},
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["users"][0]["email"] == alpha_email

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"'{suffix}'", "sort": "name", "order": "asc", "limit": 2},
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["total"] == 3
    assert [u["email"] for u in response.json()["data"]["users"]] == [alpha_email, beta_email]

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"'{suffix}'", "sort": "name", "order": "asc", "limit": 2, "offset": 2},
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["total"] == 3
    assert [u["email"] for u in response.json()["data"]["users"]] == [gamma_email]

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"'{suffix}'", "offset": 10},
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["total"] == 3
    assert response.json()["data"]["users"] == []


@pytest.mark.parametrize(
    "params",
    [
        pytest.param({"sort": "status"}, id="sort_outside_the_enum"),
        pytest.param({"order": "sideways"}, id="order_outside_the_enum"),
        pytest.param({"limit": -1}, id="negative_limit"),
        pytest.param({"offset": -1}, id="negative_offset"),
        pytest.param({"query": "role = admin"}, id="query_key_outside_the_reserved_set"),
        pytest.param({"query": "status CONTAINS act"}, id="query_operator_not_allowed_on_status"),
        pytest.param({"query": "name ="}, id="query_syntax_error"),
    ],
)
def test_list_users_v3_rejects_invalid_params(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    params: dict,
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params=params,
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text


def test_list_users_v3_forbidden_for_non_admin(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    suffix = secrets.token_hex(4)
    viewer_email = f"viewer+{suffix}@integration.test"
    viewer_password = "password123Z$"

    create_active_user(signoz, admin_token, email=viewer_email, role="signoz-viewer", password=viewer_password, name="v3 viewer")
    viewer_token = get_token(viewer_email, viewer_password)

    response = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        headers={"Authorization": f"Bearer {viewer_token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.FORBIDDEN, response.text


def test_list_users_v3_hides_root_user(
    signoz: types.SigNoz,
    signoz_hide_root_user: types.SigNoz,
    get_token: Callable[[str, str], str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {admin_token}"}

    visible_resp = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"limit": 200},
        headers=headers,
        timeout=5,
    )
    assert visible_resp.status_code == HTTPStatus.OK, visible_resp.text
    visible_data = visible_resp.json()["data"]
    assert any(u["isRoot"] is True for u in visible_data["users"])

    hidden_resp = requests.get(
        signoz_hide_root_user.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"limit": 200},
        headers=headers,
        timeout=5,
    )
    assert hidden_resp.status_code == HTTPStatus.OK, hidden_resp.text
    hidden_data = hidden_resp.json()["data"]
    assert all(u["isRoot"] is False for u in hidden_data["users"])
    assert hidden_data["total"] == visible_data["total"] - 1

    page_resp = requests.get(
        signoz_hide_root_user.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"limit": 1, "offset": 0},
        headers=headers,
        timeout=5,
    )
    assert page_resp.status_code == HTTPStatus.OK, page_resp.text
    page_data = page_resp.json()["data"]
    assert len(page_data["users"]) == 1
    assert page_data["users"][0]["isRoot"] is False
    assert page_data["total"] == hidden_data["total"]
