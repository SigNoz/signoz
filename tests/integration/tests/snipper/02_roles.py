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
)

SNIPS_BASE = "/api/v1/snips"
EDITOR_EMAIL = "editor+snipper@integration.test"
VIEWER_EMAIL = "viewer+snipper@integration.test"
CUSTOM_EMAIL = "customrole+snipper@integration.test"
TEST_PASSWORD = "password123Z$"
CUSTOM_ROLE_NAME = "snipper-empty-custom-role"


def test_apply_license(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)


def test_editor_and_viewer_can_create_and_resolve(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    admin_create = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": "/logs/logs-explorer?panelTypes=list#from=admin"},
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=5,
    )
    assert admin_create.status_code == HTTPStatus.CREATED, admin_create.text
    admin_snip_id = admin_create.json()["data"]["id"]

    create_active_user(signoz, admin_token, email=EDITOR_EMAIL, role="signoz-editor", password=TEST_PASSWORD, name="snipper-editor")
    create_active_user(signoz, admin_token, email=VIEWER_EMAIL, role="signoz-viewer", password=TEST_PASSWORD, name="snipper-viewer")

    for email, path in [
        (EDITOR_EMAIL, "/logs/logs-explorer?panelTypes=list#from=editor"),
        (VIEWER_EMAIL, "/logs/logs-explorer?panelTypes=list#from=viewer"),
    ]:
        token = get_token(email, TEST_PASSWORD)

        create_resp = requests.post(
            signoz.self.host_configs["8080"].get(SNIPS_BASE),
            json={"url": path},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert create_resp.status_code == HTTPStatus.CREATED, f"{email} create: {create_resp.text}"
        own_snip_id = create_resp.json()["data"]["id"]

        own_get = requests.get(
            signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{own_snip_id}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert own_get.status_code == HTTPStatus.OK, f"{email} get own: {own_get.text}"

        admin_get = requests.get(
            signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{admin_snip_id}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert admin_get.status_code == HTTPStatus.OK, f"{email} get admin snip: {admin_get.text}"
        assert admin_get.json()["data"]["fragment"] == "from=admin"


def test_custom_role_without_grants_can_create_and_resolve(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
):
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    create_role(admin_token, CUSTOM_ROLE_NAME, [])
    user_id = create_active_user(signoz, admin_token, email=CUSTOM_EMAIL, role="signoz-viewer", password=TEST_PASSWORD, name="snipper-custom")
    change_user_role(signoz, admin_token, user_id, "signoz-viewer", CUSTOM_ROLE_NAME)

    custom_token = get_token(CUSTOM_EMAIL, TEST_PASSWORD)

    create_resp = requests.post(
        signoz.self.host_configs["8080"].get(SNIPS_BASE),
        json={"url": "/traces-explorer?panelTypes=list#from=custom"},
        headers={"Authorization": f"Bearer {custom_token}"},
        timeout=5,
    )
    assert create_resp.status_code == HTTPStatus.CREATED, create_resp.text
    snip_id = create_resp.json()["data"]["id"]

    get_resp = requests.get(
        signoz.self.host_configs["8080"].get(f"{SNIPS_BASE}/{snip_id}"),
        headers={"Authorization": f"Bearer {custom_token}"},
        timeout=5,
    )
    assert get_resp.status_code == HTTPStatus.OK, get_resp.text
    assert get_resp.json()["data"]["fragment"] == "from=custom"
