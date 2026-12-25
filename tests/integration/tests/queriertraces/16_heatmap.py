from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.querier import (
    RequestType,
    assert_distribution_sums_heatmap,
    build_formula_query,
    build_group_by_field,
    build_heatmap_query,
    build_linear_bucket_options,
    build_log_bucket_options,
    get_all_series,
    get_buckets,
    get_error_message,
    get_heatmap_columns,
    make_query_request,
)
from fixtures.traces import TraceIdGenerator, Traces, TracesKind


def test_duration_heatmap(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    durations = [timedelta(0)] + [timedelta(milliseconds=5)] * 6 + [timedelta(seconds=1)] * 3 + [timedelta(seconds=30)]
    insert_traces(
        [
            Traces(
                timestamp=now - timedelta(minutes=2, seconds=index),
                duration=duration,
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                name="GET /cart",
                kind=TracesKind.SPAN_KIND_SERVER,
                resources={"service.name": "heatmap-cart"},
            )
            for index, duration in enumerate(durations)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int(now.timestamp() * 1000)
    queries = [build_heatmap_query("A", "traces", "duration_nano", filter_expression="service.name = 'heatmap-cart'", bucket_options=build_log_bucket_options(0))]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    # a doubling per bucket in nanoseconds: 5ms is in (2^22, 2^23], 1s in
    # (2^29, 2^30] and 30s in (2^34, 2^35], and 2^22 is the rung under 5ms; a
    # 0ns span is counted at 0
    buckets = get_buckets(data, "A")
    assert buckets == pytest.approx([0.0] + [float(2**power) for power in range(22, 36)])

    totals = [sum(column["values"][slot] for column in get_heatmap_columns(data, "A")) for slot in range(len(buckets) + 1)]
    assert {buckets[slot]: total for slot, total in enumerate(totals) if total} == {0.0: 1, 2.0**23: 6, 2.0**30: 3, 2.0**35: 1}
    assert sum(totals) == len(durations)


def test_span_attribute_heatmap(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    rows_returned = [5, 5, 5, 45, 45, 250]
    insert_traces(
        [
            Traces(
                timestamp=now - timedelta(minutes=2, seconds=index),
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                name="SELECT orders",
                kind=TracesKind.SPAN_KIND_CLIENT,
                resources={"service.name": "heatmap-orders-db"},
                attributes={"db.rows_returned": rows},
            )
            for index, rows in enumerate(rows_returned)
        ]
        # a span without the attribute is not counted
        + [
            Traces(
                timestamp=now - timedelta(minutes=2, seconds=index),
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                name="BEGIN",
                kind=TracesKind.SPAN_KIND_CLIENT,
                resources={"service.name": "heatmap-orders-db"},
            )
            for index in range(2)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int(now.timestamp() * 1000)
    queries = [build_heatmap_query("A", "traces", "db.rows_returned", filter_expression="service.name = 'heatmap-orders-db'", bucket_options=build_linear_bucket_options(100, 10))]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    # 100 split into 10 gives (0, 10], (10, 20], ... (90, 100]: 5 is in the
    # first, 45 in (40, 50], and 250 is past 100 so it counts in the overflow
    buckets = get_buckets(data, "A")
    assert buckets == pytest.approx([0.0, 10.0, 20.0, 30.0, 40.0, 50.0])
    assert [sum(column["values"][slot] for column in get_heatmap_columns(data, "A")) for slot in range(len(buckets) + 1)] == [0, 3, 0, 0, 0, 2, 1]


@pytest.mark.parametrize("disabled_expression", ["db.rows_returned", "count()"], ids=["bare_field", "aggregation"])
def test_disabled_query_without_formula(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    disabled_expression: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_traces(
        [
            Traces(
                timestamp=now - timedelta(minutes=2, seconds=index),
                duration=duration,
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                name="SELECT carts",
                kind=TracesKind.SPAN_KIND_CLIENT,
                resources={"service.name": "heatmap-disabled-input"},
                attributes={"db.rows_returned": 5},
            )
            for index, duration in enumerate([timedelta(milliseconds=5), timedelta(seconds=1)])
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int(now.timestamp() * 1000)
    drawn = build_heatmap_query("A", "traces", "duration_nano", filter_expression="service.name = 'heatmap-disabled-input'", bucket_options=build_log_bucket_options(0))
    alone = make_query_request(signoz, token, start_ms, end_ms, [drawn], request_type=RequestType.HEATMAP)
    assert alone.status_code == HTTPStatus.OK, alone.text

    # no formula reads the disabled query, so it does not run
    queries = [drawn, build_heatmap_query("B", "traces", disabled_expression, filter_expression="service.name = 'heatmap-disabled-input'", disabled=True)]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    assert [result["queryName"] for result in data["data"]["data"]["results"]] == ["A"]
    assert get_buckets(data, "A") == pytest.approx(get_buckets(alone.json(), "A"))
    assert [column["values"] for column in get_heatmap_columns(data, "A")] == [column["values"] for column in get_heatmap_columns(alone.json(), "A")]


@pytest.mark.parametrize("request_type", [RequestType.HEATMAP, RequestType.DISTRIBUTION], ids=["heatmap", "distribution"])
@pytest.mark.parametrize("expression", ["duration_nano", "avg(duration_nano)"], ids=["bare_field", "aggregation"])
def test_formula_over_traces_query(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    expression: str,
    request_type: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        int((now - timedelta(minutes=5)).timestamp() * 1000),
        int(now.timestamp() * 1000),
        [
            build_heatmap_query("A", "traces", expression, disabled=True),
            build_formula_query("F1", "A * 2"),
        ],
        request_type=request_type,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert 'formula "F1" reads logs or traces query "A", but logs and traces heatmaps do not support formulas' in get_error_message(response.json())


def test_grouped_heatmap_limit_keeps_whole_window_group_order(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # heatmap-steady: one span in each of three minutes, 3 in all. heatmap-spike: two spans in one minute.
    # steady has the larger total, spike the larger average per minute.
    insert_traces(
        [
            Traces(
                timestamp=now - timedelta(minutes=minute, seconds=second),
                duration=timedelta(milliseconds=5),
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                name="GET /cart",
                kind=TracesKind.SPAN_KIND_SERVER,
                resources={"service.name": service},
            )
            for service, minute, second in [("heatmap-steady", 1, 1), ("heatmap-steady", 2, 1), ("heatmap-steady", 3, 1), ("heatmap-spike", 1, 2), ("heatmap-spike", 1, 3)]
        ]
    )

    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        int((now - timedelta(minutes=5)).timestamp() * 1000),
        int(now.timestamp() * 1000),
        [
            build_heatmap_query(
                "A",
                "traces",
                "duration_nano",
                group_by=[build_group_by_field("service.name", "string", "resource")],
                limit=2,
                filter_expression="service.name IN ('heatmap-steady', 'heatmap-spike')",
                bucket_options=build_log_bucket_options(0),
            )
        ],
        request_type=RequestType.HEATMAP,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert [series["labels"][0]["value"] for series in get_all_series(response.json(), "A")] == ["heatmap-steady", "heatmap-spike"]
