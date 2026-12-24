from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, add_license


def test_apply_license(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)


@pytest.mark.parametrize(
    "path",
    [
        pytest.param("/api/v2/metric_reduction_rules", id="create"),
        pytest.param("/api/v2/metric_reduction_rules/preview", id="preview"),
    ],
)
def test_span_metric_rule_is_rejected(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    path: str,
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(path),
        headers={"authorization": f"Bearer {token}"},
        json={"metricName": "signoz_calls_total", "matchType": "drop", "labels": ["operation"]},
        timeout=30,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "metric_reduction_rule_span_metric", response.text
