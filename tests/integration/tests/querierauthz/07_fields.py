from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, change_user_role, create_active_user
from fixtures.role import transaction_group

user_password = "password123Z$"
all_fields_role = "fields-all"
all_fields_email = "fields-all@telemetry.test"
logs_field_role = "fields-logs"
logs_field_email = "fields-logs@telemetry.test"
meter_field_role = "fields-meter"
meter_field_email = "fields-meter@telemetry.test"
telemetry_only_role = "fields-telemetry-only"
telemetry_only_email = "fields-telemetry-only@telemetry.test"
viewer_email = "fields-viewer@telemetry.test"

passwords = {
    USER_ADMIN_EMAIL: USER_ADMIN_PASSWORD,
    all_fields_email: user_password,
    logs_field_email: user_password,
    meter_field_email: user_password,
    telemetry_only_email: user_password,
    viewer_email: user_password,
}


def test_setup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
) -> None:
    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    for role, email, groups in [
        (
            all_fields_role,
            all_fields_email,
            [
                transaction_group("read", "metaresource", "logs-field", ["*"]),
                transaction_group("read", "metaresource", "traces-field", ["*"]),
                transaction_group("read", "metaresource", "metrics-field", ["*"]),
                transaction_group("read", "metaresource", "audit-logs-field", ["*"]),
                transaction_group("read", "metaresource", "meter-metrics-field", ["*"]),
            ],
        ),
        (logs_field_role, logs_field_email, [transaction_group("read", "metaresource", "logs-field", ["*"])]),
        (meter_field_role, meter_field_email, [transaction_group("read", "metaresource", "meter-metrics-field", ["*"])]),
        (
            telemetry_only_role,
            telemetry_only_email,
            [
                transaction_group("read", "telemetryresource", "logs", ["*"]),
                transaction_group("read", "telemetryresource", "traces", ["*"]),
                transaction_group("read", "telemetryresource", "metrics", ["*"]),
            ],
        ),
    ]:
        create_role(admin_token, role, groups)
        user_id = create_active_user(signoz, admin_token, email=email, role="signoz-viewer", password=user_password)
        change_user_role(signoz, admin_token, user_id, "signoz-viewer", role)

    create_active_user(signoz, admin_token, email=viewer_email, role="signoz-viewer", password=user_password)


@pytest.mark.parametrize("path", ["/api/v1/fields/keys", "/api/v1/fields/values"])
@pytest.mark.parametrize(
    ("email", "params", "expected"),
    [
        (all_fields_email, {"signal": "logs"}, HTTPStatus.OK),
        (all_fields_email, {"signal": "traces"}, HTTPStatus.OK),
        (all_fields_email, {"signal": "metrics"}, HTTPStatus.OK),
        (all_fields_email, {"signal": "logs", "source": "audit"}, HTTPStatus.OK),
        (all_fields_email, {"signal": "metrics", "source": "meter"}, HTTPStatus.OK),
        (all_fields_email, {}, HTTPStatus.OK),
        (logs_field_email, {"signal": "logs"}, HTTPStatus.OK),
        (logs_field_email, {"signal": "traces"}, HTTPStatus.FORBIDDEN),
        (logs_field_email, {"signal": "logs", "source": "audit"}, HTTPStatus.FORBIDDEN),
        (logs_field_email, {"signal": "logs", "source": "AUDIT"}, HTTPStatus.FORBIDDEN),
        (logs_field_email, {"signal": "logs", "source": " audit "}, HTTPStatus.FORBIDDEN),
        # no signal searches logs, traces and metrics, so it needs all three field kinds
        (logs_field_email, {}, HTTPStatus.FORBIDDEN),
        (meter_field_email, {"signal": "metrics", "source": "meter"}, HTTPStatus.OK),
        (meter_field_email, {"signal": "metrics"}, HTTPStatus.FORBIDDEN),
        (telemetry_only_email, {"signal": "logs"}, HTTPStatus.FORBIDDEN),
        (viewer_email, {"signal": "logs"}, HTTPStatus.OK),
        (viewer_email, {}, HTTPStatus.OK),
        (viewer_email, {"signal": "metrics", "source": "meter"}, HTTPStatus.OK),
        (viewer_email, {"signal": "logs", "source": "audit"}, HTTPStatus.FORBIDDEN),
        (USER_ADMIN_EMAIL, {"signal": "logs", "source": "audit"}, HTTPStatus.OK),
    ],
)
def test_fields_need_read_on_the_field_kind(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    path: str,
    email: str,
    params: dict[str, str],
    expected: HTTPStatus,
) -> None:
    response = requests.get(
        signoz.self.host_configs["8080"].get(path),
        params={**params, "name": "service.name"},
        headers={"Authorization": f"Bearer {get_token(email, passwords[email])}"},
        timeout=10,
    )
    assert response.status_code == expected, response.text


def test_fields_reject_unknown_signal(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
) -> None:
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v1/fields/keys"),
        params={"signal": "profiles"},
        headers={"Authorization": f"Bearer {get_token(all_fields_email, user_password)}"},
        timeout=10,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
