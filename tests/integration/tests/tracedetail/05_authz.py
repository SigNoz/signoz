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
)
from fixtures.role import transaction_group
from fixtures.traces import TraceIdGenerator

user_password = "password123Z$"
viewer_email = "tracedetail-viewer@telemetry.test"
scoped_role = "tracedetail-scope-key-a"
scoped_email = "tracedetail-scope-key-a@telemetry.test"
logs_role = "tracedetail-logs-only"
logs_email = "tracedetail-logs-only@telemetry.test"
trace_id = TraceIdGenerator.trace_id()
span_id = TraceIdGenerator.span_id()

routes = [
    pytest.param("GET", f"/api/v1/traces/{trace_id}/summary", None, id="summary"),
    pytest.param("POST", f"/api/v4/traces/{trace_id}/waterfall", {"selectedSpanId": "", "uncollapsedSpans": []}, id="waterfall"),
    pytest.param("POST", f"/api/v1/traces/{trace_id}/aggregations", {"aggregations": [{"field": {"name": "service.name", "fieldContext": "resource"}, "aggregation": "span_count"}]}, id="aggregations"),
    pytest.param("POST", f"/api/v3/traces/{trace_id}/flamegraph", {"selectedSpanId": ""}, id="flamegraph"),
    pytest.param("GET", f"/api/v1/traces/{trace_id}/thread", None, id="thread"),
    pytest.param("GET", f"/api/v1/traces/{trace_id}/highlights", None, id="highlights"),
    pytest.param("GET", f"/api/v1/traces/{trace_id}/spans", None, id="spans"),
    pytest.param("GET", f"/api/v1/traces/{trace_id}/spans/{span_id}", None, id="span"),
    pytest.param("GET", f"/api/v1/traces/{trace_id}/spans/{span_id}/children", None, id="children"),
    pytest.param("GET", f"/api/v1/traces/{trace_id}/spans/{span_id}/descendants", None, id="descendants"),
    pytest.param("GET", f"/api/v1/traces/{trace_id}/spans/{span_id}/ancestors", None, id="ancestors"),
]


def test_setup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)

    admin_token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    create_active_user(signoz, admin_token, email=viewer_email, role="signoz-viewer", password=user_password)

    create_role(admin_token, scoped_role, [transaction_group("read", "telemetryresource", "traces", ["builder_query/signoz.workspace.key.id/key-a"])])
    scoped_user = create_active_user(signoz, admin_token, email=scoped_email, role="signoz-viewer", password=user_password)
    change_user_role(signoz, admin_token, scoped_user, "signoz-viewer", scoped_role)

    create_role(admin_token, logs_role, [transaction_group("read", "telemetryresource", "logs", ["builder_query/*"])])
    logs_user = create_active_user(signoz, admin_token, email=logs_email, role="signoz-viewer", password=user_password)
    change_user_role(signoz, admin_token, logs_user, "signoz-viewer", logs_role)


@pytest.mark.parametrize(("method", "path", "body"), routes)
@pytest.mark.parametrize(
    ("email", "allowed"),
    [(USER_ADMIN_EMAIL, True), (viewer_email, True), (scoped_email, False), (logs_email, False)],
    ids=["admin", "viewer", "traces_scoped_to_key", "logs_only"],
)
def test_routes_need_traces_read_on_every_trace(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    method: str,
    path: str,
    body: dict | None,
    email: str,
    allowed: bool,
) -> None:
    token = get_token(email, USER_ADMIN_PASSWORD if email == USER_ADMIN_EMAIL else user_password)
    response = requests.request(method, signoz.self.host_configs["8080"].get(path), json=body, headers={"Authorization": f"Bearer {token}"}, timeout=10)
    assert (response.status_code != HTTPStatus.FORBIDDEN) == allowed, response.text
