from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD

LOG_PIPELINES_BASE = "/api/v2/log_pipelines"


@pytest.fixture
def delete_log_pipelines(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    yield
    headers = {"Authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"}
    response = requests.get(signoz.self.host_configs["8080"].get(LOG_PIPELINES_BASE), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    for pipeline in response.json()["data"]["pipelines"]:
        requests.delete(signoz.self.host_configs["8080"].get(f"{LOG_PIPELINES_BASE}/{pipeline['id']}"), headers=headers, timeout=5)
