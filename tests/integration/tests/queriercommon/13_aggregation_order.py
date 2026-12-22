from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.logs import Logs
from fixtures.metrics import Metrics
from fixtures.querier import (
    RequestType,
    build_aggregation,
    build_group_by_field,
    build_metrics_aggregation,
    build_order_by,
    build_scalar_query,
    make_query_request,
)
from fixtures.traces import TraceIdGenerator, Traces, TracesKind, TracesStatusCode

MINUTE = timedelta(minutes=1)

# Rows seeded per service in each of the two minute buckets.
SERVICE_COUNTS = {"service-a": 5, "service-b": 3, "service-c": 7, "service-d": 1}
BY_COUNT_ASC = ["service-d", "service-b", "service-a", "service-c"]
# The second aggregation is max(10 - count), which ranks services in reverse of count().
BY_SECOND_AGGREGATION_ASC = BY_COUNT_ASC[::-1]

METRIC_NAME = "test.aggregation.order"
SERVICE_GAUGES = {"service-a": 50.0, "service-b": 30.0, "service-c": 70.0, "service-d": 10.0}


@pytest.mark.parametrize("order_key", ["count()", "__result", "__result_0"], ids=["expression", "bare_result", "result_column"])
@pytest.mark.parametrize("direction", ["asc", "desc"])
@pytest.mark.parametrize("limit", [None, 2], ids=["no_limit", "limit_2"])
@pytest.mark.parametrize("request_type", [RequestType.TIME_SERIES, RequestType.SCALAR])
def test_logs_single_aggregation_order(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    request_type: str,
    limit: int | None,
    direction: str,
    order_key: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_logs(
        [
            Logs(
                timestamp=now - minute * MINUTE - timedelta(seconds=i + 1),
                resources={"service.name": service},
                body=f"{service} log {minute} {i}",
            )
            for minute in range(2)
            for service, count in SERVICE_COUNTS.items()
            for i in range(count)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        start_ms=int((now - 5 * MINUTE).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=request_type,
        queries=[
            build_scalar_query(
                name="A",
                signal="logs",
                aggregations=[build_aggregation("count()")],
                group_by=[build_group_by_field("service.name", "string", "resource")],
                order=[build_order_by(order_key, direction)],
                limit=limit,
            )
        ],
    )
    assert response.status_code == HTTPStatus.OK, response.text

    services = (BY_COUNT_ASC if direction == "asc" else BY_COUNT_ASC[::-1])[:limit]
    result = response.json()["data"]["data"]["results"][0]
    if request_type == RequestType.SCALAR:
        assert result["data"] == [[service, 2 * SERVICE_COUNTS[service]] for service in services]
    else:
        series = result["aggregations"][0]["series"]
        assert [(s["labels"][0]["value"], [point["value"] for point in s["values"]]) for s in series] == [(service, [SERVICE_COUNTS[service]] * 2) for service in services]


@pytest.mark.parametrize("order_key", ["max(size)", "__result_1"], ids=["expression", "result_column"])
@pytest.mark.parametrize("direction", ["asc", "desc"])
@pytest.mark.parametrize("limit", [None, 2], ids=["no_limit", "limit_2"])
@pytest.mark.parametrize("request_type", [RequestType.TIME_SERIES, RequestType.SCALAR])
def test_logs_multiple_aggregations_order_by_second(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    request_type: str,
    limit: int | None,
    direction: str,
    order_key: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_logs(
        [
            Logs(
                timestamp=now - minute * MINUTE - timedelta(seconds=i + 1),
                resources={"service.name": service},
                attributes={"size": 10 - count},
                body=f"{service} log {minute} {i}",
            )
            for minute in range(2)
            for service, count in SERVICE_COUNTS.items()
            for i in range(count)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        start_ms=int((now - 5 * MINUTE).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=request_type,
        queries=[
            build_scalar_query(
                name="A",
                signal="logs",
                aggregations=[build_aggregation("count()"), build_aggregation("max(size)")],
                group_by=[build_group_by_field("service.name", "string", "resource")],
                order=[build_order_by(order_key, direction)],
                limit=limit,
            )
        ],
    )
    assert response.status_code == HTTPStatus.OK, response.text

    services = (BY_SECOND_AGGREGATION_ASC if direction == "asc" else BY_SECOND_AGGREGATION_ASC[::-1])[:limit]
    result = response.json()["data"]["data"]["results"][0]
    if request_type == RequestType.SCALAR:
        assert result["data"] == [[service, 2 * SERVICE_COUNTS[service], 10 - SERVICE_COUNTS[service]] for service in services]
    else:
        series_by_aggregation = {aggregation["index"]: aggregation["series"] for aggregation in result["aggregations"]}
        assert [(s["labels"][0]["value"], [point["value"] for point in s["values"]]) for s in series_by_aggregation[0]] == [(service, [SERVICE_COUNTS[service]] * 2) for service in services]
        assert [(s["labels"][0]["value"], [point["value"] for point in s["values"]]) for s in series_by_aggregation[1]] == [(service, [10 - SERVICE_COUNTS[service]] * 2) for service in services]


@pytest.mark.parametrize("order_key", ["count()", "__result", "__result_0"], ids=["expression", "bare_result", "result_column"])
@pytest.mark.parametrize("direction", ["asc", "desc"])
@pytest.mark.parametrize("limit", [None, 2], ids=["no_limit", "limit_2"])
@pytest.mark.parametrize("request_type", [RequestType.TIME_SERIES, RequestType.SCALAR])
def test_traces_single_aggregation_order(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    request_type: str,
    limit: int | None,
    direction: str,
    order_key: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_traces(
        [
            Traces(
                timestamp=now - minute * MINUTE - timedelta(seconds=i + 1),
                kind=TracesKind.SPAN_KIND_SERVER,
                status_code=TracesStatusCode.STATUS_CODE_OK,
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                resources={"service.name": service},
                name=f"{service} span {minute} {i}",
            )
            for minute in range(2)
            for service, count in SERVICE_COUNTS.items()
            for i in range(count)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        start_ms=int((now - 5 * MINUTE).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=request_type,
        queries=[
            build_scalar_query(
                name="A",
                signal="traces",
                aggregations=[build_aggregation("count()")],
                group_by=[build_group_by_field("service.name", "string", "resource")],
                order=[build_order_by(order_key, direction)],
                limit=limit,
            )
        ],
    )
    assert response.status_code == HTTPStatus.OK, response.text

    services = (BY_COUNT_ASC if direction == "asc" else BY_COUNT_ASC[::-1])[:limit]
    result = response.json()["data"]["data"]["results"][0]
    if request_type == RequestType.SCALAR:
        assert result["data"] == [[service, 2 * SERVICE_COUNTS[service]] for service in services]
    else:
        series = result["aggregations"][0]["series"]
        assert [(s["labels"][0]["value"], [point["value"] for point in s["values"]]) for s in series] == [(service, [SERVICE_COUNTS[service]] * 2) for service in services]


@pytest.mark.parametrize("order_key", ["max(duration_nano)", "__result_1"], ids=["expression", "result_column"])
@pytest.mark.parametrize("direction", ["asc", "desc"])
@pytest.mark.parametrize("limit", [None, 2], ids=["no_limit", "limit_2"])
@pytest.mark.parametrize("request_type", [RequestType.TIME_SERIES, RequestType.SCALAR])
def test_traces_multiple_aggregations_order_by_second(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    request_type: str,
    limit: int | None,
    direction: str,
    order_key: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_traces(
        [
            Traces(
                timestamp=now - minute * MINUTE - timedelta(seconds=i + 1),
                duration=timedelta(milliseconds=10 - count),
                kind=TracesKind.SPAN_KIND_SERVER,
                status_code=TracesStatusCode.STATUS_CODE_OK,
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                resources={"service.name": service},
                name=f"{service} span {minute} {i}",
            )
            for minute in range(2)
            for service, count in SERVICE_COUNTS.items()
            for i in range(count)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        start_ms=int((now - 5 * MINUTE).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=request_type,
        queries=[
            build_scalar_query(
                name="A",
                signal="traces",
                aggregations=[build_aggregation("count()"), build_aggregation("max(duration_nano)")],
                group_by=[build_group_by_field("service.name", "string", "resource")],
                order=[build_order_by(order_key, direction)],
                limit=limit,
            )
        ],
    )
    assert response.status_code == HTTPStatus.OK, response.text

    services = (BY_SECOND_AGGREGATION_ASC if direction == "asc" else BY_SECOND_AGGREGATION_ASC[::-1])[:limit]
    result = response.json()["data"]["data"]["results"][0]
    if request_type == RequestType.SCALAR:
        assert result["data"] == [[service, 2 * SERVICE_COUNTS[service], (10 - SERVICE_COUNTS[service]) * 1e6] for service in services]
    else:
        series_by_aggregation = {aggregation["index"]: aggregation["series"] for aggregation in result["aggregations"]}
        assert [(s["labels"][0]["value"], [point["value"] for point in s["values"]]) for s in series_by_aggregation[0]] == [(service, [SERVICE_COUNTS[service]] * 2) for service in services]
        assert [(s["labels"][0]["value"], [point["value"] for point in s["values"]]) for s in series_by_aggregation[1]] == [(service, [(10 - SERVICE_COUNTS[service]) * 1e6] * 2) for service in services]


@pytest.mark.parametrize(
    "order_key",
    [f"sum({METRIC_NAME})", "__result", "__result_0", "0"],
    ids=["expression", "bare_result", "result_column", "aggregation_index"],
)
@pytest.mark.parametrize("direction", ["asc", "desc"])
@pytest.mark.parametrize("limit", [None, 2], ids=["no_limit", "limit_2"])
@pytest.mark.parametrize("request_type", [RequestType.TIME_SERIES, RequestType.SCALAR])
def test_metrics_aggregation_order(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_metrics: Callable[[list[Metrics]], None],
    request_type: str,
    limit: int | None,
    direction: str,
    order_key: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_metrics(
        [
            Metrics(
                metric_name=METRIC_NAME,
                labels={"service.name": service},
                timestamp=now - minute * MINUTE - timedelta(seconds=1),
                temporality="Unspecified",
                type_="Gauge",
                is_monotonic=False,
                value=value,
            )
            for minute in range(2)
            for service, value in SERVICE_GAUGES.items()
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        start_ms=int((now - 5 * MINUTE).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=request_type,
        queries=[
            build_scalar_query(
                name="A",
                signal="metrics",
                aggregations=[build_metrics_aggregation(METRIC_NAME, "latest", "sum", "unspecified", reduce_to="last")],
                group_by=[build_group_by_field("service.name", "string", "attribute")],
                order=[build_order_by(order_key, direction)],
                limit=limit,
            )
        ],
    )
    assert response.status_code == HTTPStatus.OK, response.text

    by_value_asc = sorted(SERVICE_GAUGES, key=SERVICE_GAUGES.get)
    services = (by_value_asc if direction == "asc" else by_value_asc[::-1])[:limit]
    result = response.json()["data"]["data"]["results"][0]
    if request_type == RequestType.SCALAR:
        assert result["data"] == [[service, SERVICE_GAUGES[service]] for service in services]
    else:
        series = result["aggregations"][0]["series"]
        assert [(s["labels"][0]["value"], [point["value"] for point in s["values"]]) for s in series] == [(service, [SERVICE_GAUGES[service]] * 2) for service in services]
