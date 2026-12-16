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
)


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
    create_user: Callable[..., str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {admin_token}"}
    suffix = secrets.token_hex(4)

    alpha_email = f"z-alpha+{suffix}@integration.test"
    beta_email = f"a-beta+{suffix}@integration.test"
    gamma_email = f"m-gamma+{suffix}@integration.test"
    password = "password123Z$"

    alpha_id = create_user(email=alpha_email, role="signoz-viewer", password=password, name=f"Alpha {suffix}")
    time.sleep(0.02)

    create_user(email=beta_email, role="signoz-viewer", name=f"Beta {suffix}")
    time.sleep(0.02)

    gamma_id = create_user(email=gamma_email, role="signoz-viewer", password=password, name=f"Gamma {suffix}")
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
    create_user: Callable[..., str],
) -> None:
    suffix = secrets.token_hex(4)
    viewer_email = f"viewer+{suffix}@integration.test"
    viewer_password = "password123Z$"

    create_user(email=viewer_email, role="signoz-viewer", password=viewer_password, name="v3 viewer")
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
    create_user: Callable[..., str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {admin_token}"}
    suffix = secrets.token_hex(4)
    create_user(email=f"nonroot+{suffix}@integration.test", role="signoz-viewer", name="v3 nonroot")

    visible_root_resp = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"email = '{USER_ADMIN_EMAIL}'"},
        headers=headers,
        timeout=5,
    )
    assert visible_root_resp.status_code == HTTPStatus.OK, visible_root_resp.text
    visible_root_data = visible_root_resp.json()["data"]
    assert visible_root_data["total"] == 1
    assert visible_root_data["users"][0]["isRoot"] is True

    hidden_root_resp = requests.get(
        signoz_hide_root_user.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"query": f"email = '{USER_ADMIN_EMAIL}'"},
        headers=headers,
        timeout=5,
    )
    assert hidden_root_resp.status_code == HTTPStatus.OK, hidden_root_resp.text
    hidden_root_data = hidden_root_resp.json()["data"]
    assert hidden_root_data["total"] == 0
    assert hidden_root_data["users"] == []

    visible_resp = requests.get(
        signoz.self.host_configs["8080"].get(USERS_V3_BASE),
        params={"limit": 1, "offset": 0},
        headers=headers,
        timeout=5,
    )
    assert visible_resp.status_code == HTTPStatus.OK, visible_resp.text
    visible_total = visible_resp.json()["data"]["total"]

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
    assert page_data["total"] == visible_total - 1
