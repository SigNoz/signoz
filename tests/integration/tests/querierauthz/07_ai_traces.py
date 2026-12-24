from collections.abc import Callable
from datetime import UTC, datetime
from http import HTTPStatus

import pytest
import requests
from wiremock.resources.mappings import Mapping

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, add_license, change_user_role, create_active_user
from fixtures.querier import Aggregation, BuilderQuery, RequestType, make_preview_query_request, make_query_request
from fixtures.querierai import ai_trace_split_services, query_window
from fixtures.role import transaction_group
from fixtures.traces import Traces


@pytest.mark.parametrize(
    ("role", "selector", "expected"),
    [
        pytest.param("ai-reader", "builder_ai_query/*", HTTPStatus.OK, id="ai_wildcard"),
        pytest.param("builder-reader", "builder_query/*", HTTPStatus.FORBIDDEN, id="regular_builder_wildcard"),
        pytest.param("service-reader", "builder_query/resource.service.name/scope-agent", HTTPStatus.FORBIDDEN, id="scoped_regular_builder"),
    ],
)
def test_ai_queries_require_ai_wildcard(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
    create_role: Callable[..., str],
    insert_traces: Callable[[list[Traces]], None],
    role: str,
    selector: str,
    expected: HTTPStatus,
) -> None:
    add_license(signoz, make_http_mocks, get_token)
    admin = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    email, password = f"{role}@telemetry.test", "password123Z$"
    create_role(admin, role, [transaction_group("read", "telemetryresource", "traces", [selector])])
    user = create_active_user(signoz, admin, email=email, role="signoz-viewer", password=password)
    change_user_role(signoz, admin, user, "signoz-viewer", role)
    reader = get_token(email, password)

    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    start, end = query_window(now)
    insert_traces(ai_trace_split_services(now=now, agent_service="scope-agent", llm_service="scope-gateway"))

    query = BuilderQuery(signal="traces", query_type="builder_ai_query", filter_expression="resource.service.name = 'scope-agent'")
    for request_type in ("trace", RequestType.RAW):
        response = make_query_request(signoz, reader, start, end, [query.to_dict()], request_type=request_type)
        assert response.status_code == expected, response.text

    for expression, aggregate_over in [("count()", None), ("sum(trace.input_tokens)", None), ("count()", "spans"), ("count()", "traces")]:
        query.aggregations = [Aggregation(expression)]
        envelope = query.to_dict()
        if aggregate_over:
            envelope["spec"]["aggregateOver"] = aggregate_over
        response = make_query_request(signoz, reader, start, end, [envelope], request_type=RequestType.SCALAR)
        assert response.status_code == expected, response.text

        preview = make_preview_query_request(signoz, reader, start, end, [envelope], request_type=RequestType.SCALAR)
        assert preview.status_code == expected, preview.text


def test_scoped_ai_grant_rejected(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)
    admin = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    resp = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/roles"),
        json={
            "name": "scoped-ai-rejected",
            "description": "",
            "transactionGroups": [transaction_group("read", "telemetryresource", "traces", ["builder_ai_query/resource.service.name/scope-agent"])],
        },
        headers={"Authorization": f"Bearer {admin}"},
        timeout=5,
    )
    assert resp.status_code == HTTPStatus.BAD_REQUEST, resp.text
