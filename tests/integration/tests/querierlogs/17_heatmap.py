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
    assert_distribution_sums_heatmap,
    build_aggregation,
    build_builder_query,
    build_formula_query,
    build_group_by_field,
    build_heatmap_query,
    build_linear_bucket_options,
    build_log_bucket_options,
    build_order_by,
    build_scalar_query,
    get_all_series,
    get_buckets,
    get_error_message,
    get_heatmap_columns,
    index_series_by_label,
    make_preview_query_request,
    make_query_request,
)


def test_linear_heatmap_grouped(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    bytes_by_service = {"heatmap-svc-a": [50, 250], "heatmap-svc-b": [950, 5000]}
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(seconds=index + 1),
                resources={"service.name": service},
                attributes={"response_bytes": response_bytes},
                body=f"{service} served {response_bytes} bytes",
            )
            for service, values in bytes_by_service.items()
            for index, response_bytes in enumerate(values)
        ]
        # a log without the field is not counted
        + [
            Logs(
                timestamp=now - timedelta(seconds=index + 1),
                resources={"service.name": "heatmap-svc-a"},
                body="no response size",
            )
            for index in range(2)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int((now + timedelta(seconds=5)).timestamp() * 1000)
    queries = [
        build_heatmap_query(
            "A",
            "logs",
            "response_bytes",
            group_by=[build_group_by_field("service.name", "string", "resource")],
            filter_expression="service.name IN ('heatmap-svc-a', 'heatmap-svc-b')",
            bucket_options=build_linear_bucket_options(1000, 10),
        )
    ]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    # 1000 split into 10 gives (0, 100], (100, 200], ... (900, 1000], and 5000
    # is past 1000 so it counts in the trailing overflow
    buckets = get_buckets(data, "A")
    assert buckets == pytest.approx([0.0, 100.0, 200.0, 300.0, 400.0, 500.0, 600.0, 700.0, 800.0, 900.0, 1000.0])

    series_by_service = index_series_by_label(get_all_series(data, "A"), "service.name")
    assert set(series_by_service) == set(bytes_by_service)

    totals_by_service = {service: [sum(column["values"][slot] for column in series["values"]) for slot in range(len(buckets) + 1)] for service, series in series_by_service.items()}
    assert totals_by_service == {
        "heatmap-svc-a": [0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
        "heatmap-svc-b": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1],
    }


def test_log_heatmap(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(seconds=index + 1),
                resources={"service.name": "heatmap-log-axis"},
                attributes={"queue_depth": queue_depth},
                body=f"queue depth {queue_depth}",
            )
            for index, queue_depth in enumerate([100, 300, 600])
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int((now + timedelta(seconds=5)).timestamp() * 1000)
    queries = [
        build_heatmap_query(
            "A",
            "logs",
            "attribute.queue_depth",
            order=[build_order_by("attribute.queue_depth")],
            filter_expression="service.name = 'heatmap-log-axis'",
            bucket_options=build_log_bucket_options(0),
        )
    ]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    # a doubling per bucket, with one rung under the lowest bucket reached so
    # its lower bound is on the axis; (128, 256] holds nothing but stays
    buckets = get_buckets(data, "A")
    assert buckets == pytest.approx([64.0, 128.0, 256.0, 512.0, 1024.0])
    assert [sum(column["values"][slot] for column in get_heatmap_columns(data, "A")) for slot in range(len(buckets) + 1)] == [0, 1, 0, 1, 1, 0]


def test_default_axis(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(seconds=index + 1),
                resources={"service.name": "heatmap-default-axis"},
                attributes={"batch_size": 1000},
                body="batch of 1000",
            )
            for index in range(2)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int((now + timedelta(seconds=5)).timestamp() * 1000)
    queries = [build_heatmap_query("A", "logs", "batch_size", filter_expression="service.name = 'heatmap-default-axis'")]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    # no bucketOptions is the finest log axis, 16 buckets per doubling: 1000
    # sits in (2^(159/16), 2^10]
    buckets = get_buckets(data, "A")
    totals = [sum(column["values"][slot] for column in get_heatmap_columns(data, "A")) for slot in range(len(buckets) + 1)]
    holding = [slot for slot, total in enumerate(totals) if total]
    assert holding == [len(buckets) - 1]
    assert totals[holding[0]] == 2
    assert buckets[-2:] == pytest.approx([2 ** (159 / 16), 1024.0])


@pytest.mark.parametrize(
    "aggregations, expected_message",
    [
        pytest.param(
            [build_aggregation("count()")],
            'a logs or traces heatmap counts events by the field named as its aggregation, got "count()"',
            id="count_aggregation",
        ),
        pytest.param(
            [build_aggregation("response_bytes"), build_aggregation("queue_depth")],
            "a heatmap renders one bucket axis, but the query has 2 aggregations",
            id="two_aggregations",
        ),
    ],
)
def test_heatmap_rejections(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    aggregations: list[dict],
    expected_message: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        int((now - timedelta(minutes=5)).timestamp() * 1000),
        int(now.timestamp() * 1000),
        [build_scalar_query("A", "logs", aggregations)],
        request_type=RequestType.HEATMAP,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert expected_message in get_error_message(response.json())


@pytest.mark.parametrize("disabled_expression", ["attribute.quantity", "count()"], ids=["bare_field", "aggregation"])
def test_disabled_query_without_formula(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    disabled_expression: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(seconds=index + 1),
                resources={"service.name": "heatmap-disabled-input"},
                attributes={"response_bytes": response_bytes, "quantity": quantity},
                body=f"served {response_bytes} bytes for {quantity} items",
            )
            for index, (response_bytes, quantity) in enumerate([(50, 3), (250, 7)])
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int((now + timedelta(seconds=5)).timestamp() * 1000)
    drawn = build_heatmap_query(
        "A",
        "logs",
        "response_bytes",
        filter_expression="service.name = 'heatmap-disabled-input'",
        bucket_options=build_linear_bucket_options(1000, 10),
    )
    alone = make_query_request(signoz, token, start_ms, end_ms, [drawn], request_type=RequestType.HEATMAP)
    assert alone.status_code == HTTPStatus.OK, alone.text

    # no formula reads the disabled query, so it does not run
    queries = [drawn, build_heatmap_query("B", "logs", disabled_expression, filter_expression="service.name = 'heatmap-disabled-input'", disabled=True)]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    assert [result["queryName"] for result in data["data"]["data"]["results"]] == ["A"]
    assert get_buckets(data, "A") == pytest.approx(get_buckets(alone.json(), "A"))
    assert [column["values"] for column in get_heatmap_columns(data, "A")] == [column["values"] for column in get_heatmap_columns(alone.json(), "A")]


@pytest.mark.parametrize("request_type", [RequestType.HEATMAP, RequestType.DISTRIBUTION], ids=["heatmap", "distribution"])
@pytest.mark.parametrize("expression", ["response_bytes", "avg(response_bytes)"], ids=["bare_field", "aggregation"])
def test_formula_over_logs_query(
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
            build_heatmap_query("A", "logs", expression, disabled=True),
            build_formula_query("F1", "A * 2"),
        ],
        request_type=request_type,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert 'formula "F1" reads logs or traces query "A", but logs and traces heatmaps do not support formulas' in get_error_message(response.json())


MIXED_SERVICE = "heatmap-mixed-signals"
MIXED_METRIC = "test_heatmap_mixed_signals"


@pytest.mark.parametrize("request_type", [RequestType.HEATMAP, RequestType.DISTRIBUTION], ids=["heatmap", "distribution"])
def test_mixed_signals_both_enabled(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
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
            build_heatmap_query("A", "logs", "response_bytes"),
            build_builder_query("B", MIXED_METRIC, "max", "max"),
        ],
        request_type=request_type,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert f"{request_type} requests take one enabled query, but 2 are enabled" in get_error_message(response.json())


@pytest.mark.parametrize("request_type", [RequestType.HEATMAP, RequestType.DISTRIBUTION], ids=["heatmap", "distribution"])
def test_formula_over_mixed_signals(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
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
            build_heatmap_query("A", "logs", "response_bytes", disabled=True),
            build_builder_query("B", MIXED_METRIC, "max", "max", disabled=True),
            build_formula_query("F1", "A + B"),
        ],
        request_type=request_type,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert 'formula "F1" reads logs or traces query "A", but logs and traces heatmaps do not support formulas' in get_error_message(response.json())


@pytest.mark.parametrize("hidden_formula", [False, True], ids=["no_formula", "hidden_formula"])
@pytest.mark.parametrize("drawn", ["A", "B"], ids=["logs_drawn", "metrics_drawn"])
def test_mixed_signals_one_drawn(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    insert_metrics: Callable[[list[Metrics]], None],
    drawn: str,
    hidden_formula: bool,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(seconds=index + 1),
                resources={"service.name": MIXED_SERVICE},
                attributes={"response_bytes": response_bytes},
                body=f"served {response_bytes} bytes",
            )
            for index, response_bytes in enumerate([50, 250, 650])
        ]
    )
    insert_metrics(
        [
            Metrics(
                metric_name=MIXED_METRIC,
                labels={"host": host},
                timestamp=now - timedelta(minutes=minute + 1),
                value=value,
                type_="Gauge",
                is_monotonic=False,
            )
            for host, value in {"host-a": 120, "host-b": 480}.items()
            for minute in range(3)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int((now + timedelta(seconds=5)).timestamp() * 1000)
    bucket_options = build_linear_bucket_options(1000, 10)
    by_name = {
        "A": build_heatmap_query("A", "logs", "response_bytes", filter_expression=f"service.name = '{MIXED_SERVICE}'", bucket_options=bucket_options, disabled=drawn != "A"),
        "B": build_builder_query("B", MIXED_METRIC, "max", "max", group_by=["host"], bucket_options=bucket_options, disabled=drawn != "B"),
    }
    alone = make_query_request(signoz, token, start_ms, end_ms, [by_name[drawn]], request_type=RequestType.HEATMAP)
    assert alone.status_code == HTTPStatus.OK, alone.text
    assert get_all_series(alone.json(), drawn), f"{drawn} drew nothing on its own"

    # the other signal's query is disabled and no enabled formula reads it, so
    # it does not run; a hidden formula over it is neither run nor checked
    hidden = "B" if drawn == "A" else "A"
    queries = list(by_name.values())
    if hidden_formula:
        queries.append(build_formula_query("F1", f"{hidden} * 2", disabled=True))
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    assert [result["queryName"] for result in data["data"]["data"]["results"]] == [drawn]
    assert data["data"]["data"]["results"] == alone.json()["data"]["data"]["results"]


def test_metrics_formula_with_unread_logs_query(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_metrics: Callable[[list[Metrics]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_metrics(
        [
            Metrics(
                metric_name=MIXED_METRIC,
                labels={"host": host},
                timestamp=now - timedelta(minutes=minute + 1),
                value=value,
                type_="Gauge",
                is_monotonic=False,
            )
            for host, value in {"host-a": 120, "host-b": 480}.items()
            for minute in range(3)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int((now + timedelta(seconds=5)).timestamp() * 1000)
    metrics_only = [
        build_builder_query("B", MIXED_METRIC, "max", "max", group_by=["host"], disabled=True),
        build_formula_query("F1", "B * 2", bucket_options=build_linear_bucket_options(2000, 10)),
    ]
    alone = make_query_request(signoz, token, start_ms, end_ms, metrics_only, request_type=RequestType.HEATMAP)
    assert alone.status_code == HTTPStatus.OK, alone.text
    assert get_all_series(alone.json(), "F1"), "F1 drew nothing over the metrics query alone"

    # the formula reads only the metrics query, so the disabled logs query
    # beside it, bare field and all, does not run
    queries = [build_heatmap_query("A", "logs", "response_bytes", disabled=True), *metrics_only]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    assert [result["queryName"] for result in data["data"]["data"]["results"]] == ["F1"]
    assert get_buckets(data, "F1") == pytest.approx(get_buckets(alone.json(), "F1"))
    # a formula's series come back in no set order
    assert index_series_by_label(get_all_series(data, "F1"), "host") == index_series_by_label(get_all_series(alone.json(), "F1"), "host")


def test_preview_reads_formula_inputs_off_the_whole_request(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_metrics: Callable[[list[Metrics]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_metrics(
        [
            Metrics(
                metric_name=MIXED_METRIC,
                labels={"host": "host-a"},
                timestamp=now - timedelta(minutes=1),
                value=120,
                type_="Gauge",
                is_monotonic=False,
            )
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_preview_query_request(
        signoz,
        token,
        int((now - timedelta(minutes=5)).timestamp() * 1000),
        int(now.timestamp() * 1000),
        [
            build_heatmap_query("A", "logs", "response_bytes", disabled=True),
            build_builder_query("B", MIXED_METRIC, "max", "max", disabled=True),
            build_formula_query("F1", "B * 2", bucket_options=build_linear_bucket_options(2000, 10)),
        ],
        request_type=RequestType.HEATMAP,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    previews = response.json()["data"]["compositeQuery"]

    # the formula reads B, so B runs and previews its statement even though it
    # is previewed on its own
    assert previews["B"]["valid"], previews["B"]
    assert previews["B"]["statements"], previews["B"]

    # nothing reads A, so it does not run and has no statement
    assert previews["A"]["valid"], previews["A"]
    assert previews["A"]["statements"] == []
    assert 'query "A" is disabled and no enabled formula reads it, so it does not run' in previews["A"]["warnings"]


def test_grouped_heatmap_limit_keeps_whole_window_group_order(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # heatmap-steady: one log in each of three minutes, 3 in all. heatmap-spike: two logs in one minute.
    # steady has the larger total, spike the larger average per minute.
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(minutes=minute, seconds=second),
                resources={"service.name": service},
                attributes={"response_bytes": 50},
                body=f"{service} served 50 bytes",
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
                "logs",
                "response_bytes",
                group_by=[build_group_by_field("service.name", "string", "resource")],
                limit=2,
                filter_expression="service.name IN ('heatmap-steady', 'heatmap-spike')",
                bucket_options=build_linear_bucket_options(100, 2),
            )
        ],
        request_type=RequestType.HEATMAP,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert [series["labels"][0]["value"] for series in get_all_series(response.json(), "A")] == ["heatmap-steady", "heatmap-spike"]
