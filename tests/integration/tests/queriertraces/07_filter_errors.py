from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.querier import Aggregation, BuilderQuery, RequestType, TelemetryFieldKey, make_query_request

# Traces filter validation: the body-JSON functions has()/hasToken() are not valid on the
# traces signal. These are pre-query validation errors (400) independent of ingested data.


@pytest.mark.parametrize(
    "expression",
    [
        # has()/hasToken() support only the logs body JSON field.
        pytest.param('has(service.name, "x")', id="has_on_traces"),
        pytest.param('hasToken(name, "x")', id="hastoken_on_traces"),
    ],
)
def test_traces_filter_validation_errors(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    expression: str,
) -> None:
    now = datetime.now(tz=UTC)
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        start_ms=int((now - timedelta(seconds=30)).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=RequestType.SCALAR,
        queries=[BuilderQuery(signal="traces", name="A", filter_expression=expression, aggregations=[Aggregation("count()")]).to_dict()],
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST


@pytest.mark.parametrize("field", ["isRoot", "isEntryPoint"], ids=["is_root", "is_entry_point"])
@pytest.mark.parametrize("request_type", [RequestType.SCALAR, RequestType.TIME_SERIES], ids=["scalar", "time_series"])
def test_traces_reject_group_by_span_scope(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    field: str,
    request_type: str,
) -> None:
    now = datetime.now(tz=UTC)
    query = BuilderQuery(signal="traces", aggregations=[Aggregation("count()")], group_by=[TelemetryFieldKey(field)])
    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        start_ms=int((now - timedelta(minutes=5)).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=request_type,
        queries=[query.to_dict()],
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    error = response.json()["error"]
    assert error["code"] == "invalid_input"
    assert error["message"] == f"`{field}` can be filtered but not selected or grouped"


@pytest.mark.parametrize("field", ["attributes", "attributes_promoted", "resource", "scope"])
def test_traces_reject_select_whole_map_column(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    field: str,
) -> None:
    now = datetime.now(tz=UTC)
    query = BuilderQuery(signal="traces", limit=5, select_fields=[TelemetryFieldKey("name"), TelemetryFieldKey(field)])
    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        start_ms=int((now - timedelta(minutes=5)).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=RequestType.RAW,
        queries=[query.to_dict()],
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    error = response.json()["error"]
    assert error["code"] == "invalid_input"
    assert error["message"] == f"`{field}` is a map of keys and cannot be used as a field"
    assert error["suggestions"] == [
        "use one of its keys with a context prefix, for example `attribute.http.route`, `resource.service.name`, or `scope.name`",
        "leave `selectFields` empty to return every key of each span",
    ]
