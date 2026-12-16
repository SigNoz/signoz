from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD

METADATA_URL = "http://169.254.169.254/computeMetadata/v1/"


@pytest.mark.parametrize(
    "path,body",
    [
        pytest.param(
            "/api/v1/channels",
            {"name": "egress-v1-create", "webhook_configs": [{"url": METADATA_URL}]},
            id="v1_create",
        ),
        pytest.param(
            "/api/v1/channels/test",
            {"name": "egress-v1-test", "webhook_configs": [{"url": METADATA_URL}]},
            id="v1_test",
        ),
        pytest.param(
            "/api/v2/notification_channels",
            {"name": "egress-v2-create", "config": {"kind": "webhook", "spec": {"url": METADATA_URL}}},
            id="v2_create",
        ),
        pytest.param(
            "/api/v2/notification_channels/test",
            {"config": {"kind": "webhook", "spec": {"url": METADATA_URL}}},
            id="v2_test",
        ),
    ],
)
def test_cloud_metadata_target_is_denied(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    path: str,
    body: dict,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(path),
        json=body,
        headers={"Authorization": f"Bearer {token}"},
        timeout=10,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "egress_denied", response.text
