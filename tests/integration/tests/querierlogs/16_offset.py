from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.logs import Logs
from fixtures.querier import (
    Aggregation,
    BuilderQuery,
    OrderBy,
    RequestType,
    TelemetryFieldKey,
    build_aggregation,
    build_formula_query,
    build_group_by_field,
    build_order_by,
    build_scalar_query,
    get_all_series,
    make_query_request,
)


@pytest.mark.parametrize(
    "limit, offset, expected_services",
    [
        # limit=2 selects the top two groups in SQL first; the skipped group must still count toward that page
        pytest.param(2, 1, ["service-a", "service-b"], id="offset_within_limited_page"),
        pytest.param(2, 4, [], id="offset_past_the_end"),
    ],
)
def test_logs_time_series_offset_skips_series_in_order(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    limit: int,
    offset: int,
    expected_services: list[str],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # Ordered by count, descending: service-c 7, service-a 5, service-b 3, service-d 1, all in the bucket before now.
    service_counts = {"service-a": 5, "service-b": 3, "service-c": 7, "service-d": 1}
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(seconds=i + 1),
                resources={"service.name": service},
                body=f"{service} log {i}",
            )
            for service, count in service_counts.items()
            for i in range(count)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = make_query_request(
        signoz,
        token,
        start_ms=int((now - timedelta(minutes=5)).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=RequestType.TIME_SERIES,
        queries=[
            BuilderQuery(
                signal="logs",
                name="A",
                aggregations=[Aggregation("count()")],
                group_by=[TelemetryFieldKey("service.name", "string", "resource")],
                step_interval=60,
                limit=limit,
                offset=offset,
            ).to_dict()
        ],
    )

    assert response.status_code == HTTPStatus.OK, response.text
    bucket_ms = int((now - timedelta(minutes=1)).timestamp() * 1000)
    assert [
        (
            next(label["value"] for label in series["labels"] if label["key"]["name"] == "service.name"),
            [(point["timestamp"], point["value"]) for point in series["values"]],
        )
        for series in get_all_series(response.json(), "A")
    ] == [(service, [(bucket_ms, service_counts[service])]) for service in expected_services]


def test_logs_time_series_offset_pages_are_disjoint(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # steady: 2 logs in each of 5 minutes, 10 in all. spike: 6 logs in one minute.
    # steady has the larger total, spike the larger single-minute count.
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(minutes=minute, seconds=i + 1),
                resources={"service.name": "steady"},
                body=f"steady log {minute}-{i}",
            )
            for minute in range(1, 6)
            for i in range(2)
        ]
        + [
            Logs(
                timestamp=now - timedelta(minutes=1, seconds=i + 1),
                resources={"service.name": "spike"},
                body=f"spike log {i}",
            )
            for i in range(6)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    pages = []
    for offset in (0, 1):
        response = make_query_request(
            signoz,
            token,
            start_ms=int((now - timedelta(minutes=10)).timestamp() * 1000),
            end_ms=int(now.timestamp() * 1000),
            request_type=RequestType.TIME_SERIES,
            queries=[
                BuilderQuery(
                    signal="logs",
                    name="A",
                    aggregations=[Aggregation("count()")],
                    group_by=[TelemetryFieldKey("service.name", "string", "resource")],
                    step_interval=60,
                    limit=1,
                    offset=offset,
                ).to_dict()
            ],
        )
        assert response.status_code == HTTPStatus.OK, response.text
        pages.append(
            [
                (
                    next(label["value"] for label in series["labels"] if label["key"]["name"] == "service.name"),
                    sorted(point["value"] for point in series["values"]),
                )
                for series in get_all_series(response.json(), "A")
            ]
        )

    # Pages follow the total count over the window: steady (10) first, then spike (6).
    assert pages == [[("steady", [2, 2, 2, 2, 2])], [("spike", [6])]]


def test_logs_time_series_max_order_with_and_without_limit(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # ERROR has the larger maximum (10 vs 6) but the smaller bucket average (5 vs 6).
    start = now - timedelta(minutes=2)
    durations = {"ERROR": [10, 0], "INFO": [6, 6]}
    insert_logs(
        [
            Logs(
                timestamp=start + timedelta(minutes=i, seconds=10),
                severity_text=severity,
                attributes={"duration": duration},
                body=f"{severity} request {i}",
            )
            for severity, values in durations.items()
            for i, duration in enumerate(values)
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    for limit, offset, expected in [
        (None, None, ["INFO", "ERROR"]),  # Without a limit, Go still orders by the average of the points.
        (2, 0, ["ERROR", "INFO"]),
        (1, 0, ["ERROR"]),
        (1, 1, ["INFO"]),
    ]:
        response = make_query_request(
            signoz,
            token,
            start_ms=int(start.timestamp() * 1000),
            end_ms=int(now.timestamp() * 1000),
            request_type=RequestType.TIME_SERIES,
            queries=[
                BuilderQuery(
                    signal="logs",
                    aggregations=[Aggregation("count()"), Aggregation("max(duration)")],
                    group_by=[TelemetryFieldKey("severity_text")],
                    order=[OrderBy(TelemetryFieldKey("__result_1"), "desc")],
                    step_interval=60,
                    limit=limit,
                    offset=offset,
                ).to_dict()
            ],
        )
        assert response.status_code == HTTPStatus.OK, response.text
        aggregations = response.json()["data"]["data"]["results"][0]["aggregations"]
        assert {agg["index"] for agg in aggregations} == {0, 1}
        for agg in aggregations:
            assert [series["labels"][0]["value"] for series in agg["series"]] == expected
            for series, severity in zip(agg["series"], expected, strict=True):
                values = [1, 1] if agg["index"] == 0 else durations[severity]
                points = [(point["timestamp"], point["value"]) for point in series["values"]]
                # Both limited and unlimited queries return the newest bucket first.
                assert points == [
                    (int((start + timedelta(minutes=1)).timestamp() * 1000), values[1]),
                    (int(start.timestamp() * 1000), values[0]),
                ]


def test_logs_time_series_ties_across_pages(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # All counts tie. The explicit severity order comes before the service name tie-breaker.
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(seconds=10),
                resources={"service.name": service},
                severity_text=severity,
                body=f"{service} {severity}",
            )
            for service, severity in [("worker", "ERROR"), ("api", "INFO"), ("api", "ERROR")]
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    def page(limit: int, offset: int) -> list[tuple[str, str]]:
        query = BuilderQuery(
            signal="logs",
            aggregations=[Aggregation("count()")],
            group_by=[TelemetryFieldKey("service.name", "string", "resource"), TelemetryFieldKey("severity_text")],
            order=[OrderBy(TelemetryFieldKey("__result_0"), "desc"), OrderBy(TelemetryFieldKey("severity_text"), "asc")],
            step_interval=60,
            limit=limit,
            offset=offset,
        )
        response = make_query_request(
            signoz,
            token,
            start_ms=int((now - timedelta(minutes=1)).timestamp() * 1000),
            end_ms=int(now.timestamp() * 1000),
            request_type=RequestType.TIME_SERIES,
            queries=[query.to_dict()],
        )
        assert response.status_code == HTTPStatus.OK, response.text
        groups = []
        for series in get_all_series(response.json(), "A"):
            labels = {label["key"]["name"]: label["value"] for label in series["labels"]}
            groups.append((labels["service.name"], labels["severity_text"]))
            assert [point["value"] for point in series["values"]] == [1]
        return groups

    expected = [("api", "ERROR"), ("worker", "ERROR"), ("api", "INFO")]
    assert page(3, 0) == expected
    for offset, group in enumerate(expected):
        assert page(1, offset) == [group]


def test_logs_time_series_missing_attribute_keeps_its_page_slot(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_logs([Logs(timestamp=now - timedelta(seconds=i), attributes=attrs, body=f"request {i}") for i, attrs in enumerate([{}, {}, {}, {"region": ""}, {"region": ""}, {"region": "west"}], start=1)])
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    for limit, offset, expected in [(1, 0, [("", 3)]), (1, 1, [("", 2)]), (3, 0, [("", 3), ("", 2), ("west", 1)])]:
        query = BuilderQuery(
            signal="logs",
            aggregations=[Aggregation("count()")],
            group_by=[TelemetryFieldKey("severity_text"), TelemetryFieldKey("region", "string", "attribute")],
            step_interval=60,
            limit=limit,
            offset=offset,
        )
        response = make_query_request(
            signoz,
            token,
            start_ms=int((now - timedelta(minutes=1)).timestamp() * 1000),
            end_ms=int(now.timestamp() * 1000),
            queries=[query.to_dict(), build_formula_query("F1", "A * 2")],
            no_cache=False,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        series = get_all_series(response.json(), "A")
        assert [(item["labels"][1]["value"], point["value"]) for item in series for point in item["values"]] == expected
        assert len(series) == limit

        formula = get_all_series(response.json(), "F1")
        assert len(formula) == limit
        assert [(item["labels"][1]["value"], point["value"]) for item in formula for point in item["values"]] == [(region, count * 2) for region, count in expected]
        assert all(set(label) == {"key", "value"} for item in formula for label in item["labels"])


@pytest.mark.parametrize("explicit_order", [False, True], ids=["default_order", "explicit_order"])
def test_logs_ranked_series_functions_use_chronological_values(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    explicit_order: bool,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    start = now - timedelta(minutes=2)
    counts = {"ERROR": [6, 2], "INFO": [2, 5]}
    insert_logs(
        [
            Logs(
                timestamp=start + timedelta(minutes=minute, seconds=i + 1),
                severity_text=severity,
                body=f"{severity} log {minute} {i}",
            )
            for severity, buckets in counts.items()
            for minute, count in enumerate(buckets)
            for i in range(count)
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    first = int(start.timestamp() * 1000)
    second = first + 60_000
    # ERROR ranks first by total count even though INFO has the larger increase.
    for function, expected in [
        ("runningDiff", [[(second, -4)], [(second, 3)]]),
        ("cumulativeSum", [[(second, 8), (first, 6)], [(second, 7), (first, 2)]]),
        ("ewma3", [[(second, 4), (first, 6)], [(second, 3.5), (first, 2)]]),
    ]:
        query = build_scalar_query(
            "A",
            "logs",
            [build_aggregation("count()")],
            group_by=[build_group_by_field("severity_text", "string", "log")],
            order=[build_order_by("__result_0")] if explicit_order else None,
            step_interval=60,
            limit=2,
            functions=[{"name": function}],
        )
        response = make_query_request(
            signoz,
            token,
            start_ms=first,
            end_ms=int(now.timestamp() * 1000),
            queries=[query],
            request_type=RequestType.TIME_SERIES,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        series = get_all_series(response.json(), "A")
        assert [item["labels"][0]["value"] for item in series] == ["ERROR", "INFO"]
        assert [[(point["timestamp"], point["value"]) for point in item["values"]] for item in series] == expected, function
