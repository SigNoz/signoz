from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, change_user_role, create_active_user
from fixtures.role import transaction_group

user_password = "password123Z$"
traces_role = "substitute-vars-traces"
traces_email = "substitute-vars-traces@telemetry.test"
logs_role = "substitute-vars-logs"
logs_email = "substitute-vars-logs@telemetry.test"
viewer_email = "substitute-vars-viewer@telemetry.test"

passwords = {
    USER_ADMIN_EMAIL: USER_ADMIN_PASSWORD,
    traces_email: user_password,
    logs_email: user_password,
    viewer_email: user_password,
}

traces_spec = {"name": "A", "signal": "traces", "aggregations": [{"expression": "count()"}], "filter": {"expression": "http.route = $route"}}
logs_spec = {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}], "filter": {"expression": "http.route = $route"}}
audit_spec = {"name": "A", "signal": "logs", "source": "audit", "aggregations": [{"expression": "count()"}], "filter": {"expression": "http.route = $route"}}


def test_setup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    for role, email, kind in [(traces_role, traces_email, "traces"), (logs_role, logs_email, "logs")]:
        create_role(admin_token, role, [transaction_group("read", "telemetryresource", kind, ["*"])])
        user_id = create_active_user(signoz, admin_token, email=email, role="signoz-viewer", password=user_password)
        change_user_role(signoz, admin_token, user_id, "signoz-viewer", role)

    create_active_user(signoz, admin_token, email=viewer_email, role="signoz-viewer", password=user_password)


@pytest.mark.parametrize(
    ("email", "spec", "expected"),
    [
        (traces_email, traces_spec, HTTPStatus.OK),
        (traces_email, logs_spec, HTTPStatus.FORBIDDEN),
        (logs_email, logs_spec, HTTPStatus.OK),
        (logs_email, traces_spec, HTTPStatus.FORBIDDEN),
        (logs_email, audit_spec, HTTPStatus.FORBIDDEN),
        (viewer_email, traces_spec, HTTPStatus.OK),
        (viewer_email, logs_spec, HTTPStatus.OK),
        (viewer_email, audit_spec, HTTPStatus.FORBIDDEN),
        (USER_ADMIN_EMAIL, audit_spec, HTTPStatus.OK),
    ],
)
def test_substitute_vars_needs_read_on_the_queried_signal(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    email: str,
    spec: dict,
    expected: HTTPStatus,
) -> None:
    now = datetime.now(tz=UTC)

    response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v5/substitute_vars"),
        json={
            "schemaVersion": "v1",
            "start": int((now - timedelta(hours=1)).timestamp() * 1000),
            "end": int(now.timestamp() * 1000),
            "requestType": "time_series",
            "compositeQuery": {"queries": [{"type": "builder_query", "spec": spec}]},
            "variables": {"route": {"type": "dynamic", "value": "/checkout"}},
        },
        headers={"Authorization": f"Bearer {get_token(email, passwords[email])}"},
        timeout=10,
    )
    assert response.status_code == expected, response.text
