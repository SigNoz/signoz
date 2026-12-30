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


@pytest.mark.parametrize(
    "limit, offset, expected_severities",
    [
        pytest.param(2, 0, ["ERROR", "INFO"], id="both_groups"),
        pytest.param(1, 0, ["ERROR"], id="first_page"),
        pytest.param(1, 1, ["INFO"], id="second_page"),
    ],
)
def test_logs_time_series_limit_keeps_whole_window_group_order(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    limit: int,
    offset: int,
    expected_severities: list[str],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    start = now - timedelta(minutes=2)
    # ERROR has the larger maximum over the window (10 vs 6) but the smaller average of its two minutes (5 vs 6).
    durations = {"ERROR": [10, 0], "INFO": [6, 6]}
    insert_logs(
        [
            Logs(
                timestamp=start + timedelta(minutes=minute, seconds=10),
                severity_text=severity,
                attributes={"duration": duration},
                body=f"{severity} request {minute}",
            )
            for severity, values in durations.items()
            for minute, duration in enumerate(values)
        ]
    )

    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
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
    assert {aggregation["index"] for aggregation in aggregations} == {0, 1}
    for aggregation in aggregations:
        assert [series["labels"][0]["value"] for series in aggregation["series"]] == expected_severities
        if aggregation["index"] == 1:
            assert [sorted(point["value"] for point in series["values"]) for series in aggregation["series"]] == [sorted(durations[severity]) for severity in expected_severities]


def test_logs_time_series_limit_keeps_whole_window_group_order_with_two_keys(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    start = now - timedelta(minutes=2)
    # Maximum over the window: checkout ERROR 10, cart INFO 6, cart DEBUG 1.
    # Average of the two minutes: cart INFO 6, checkout ERROR 5.
    durations = {("checkout", "ERROR"): [10, 0], ("cart", "INFO"): [6, 6], ("cart", "DEBUG"): [1, 1]}
    insert_logs(
        [
            Logs(
                timestamp=start + timedelta(minutes=minute, seconds=10),
                resources={"service.name": service},
                severity_text=severity,
                attributes={"duration": duration},
                body=f"{service} {severity} request {minute}",
            )
            for (service, severity), values in durations.items()
            for minute, duration in enumerate(values)
        ]
    )

    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        start_ms=int(start.timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=RequestType.TIME_SERIES,
        queries=[
            BuilderQuery(
                signal="logs",
                aggregations=[Aggregation("count()"), Aggregation("max(duration)")],
                group_by=[TelemetryFieldKey("service.name"), TelemetryFieldKey("severity_text")],
                order=[OrderBy(TelemetryFieldKey("__result_1"), "desc")],
                step_interval=60,
                limit=2,
            ).to_dict()
        ],
    )
    assert response.status_code == HTTPStatus.OK, response.text

    aggregations = response.json()["data"]["data"]["results"][0]["aggregations"]
    assert {aggregation["index"] for aggregation in aggregations} == {0, 1}
    for aggregation in aggregations:
        groups = [{label["key"]["name"]: label["value"] for label in series["labels"]} for series in aggregation["series"]]
        assert groups == [
            {"service.name": "checkout", "severity_text": "ERROR"},
            {"service.name": "cart", "severity_text": "INFO"},
        ]


@pytest.mark.parametrize(
    "order, expected_severities",
    [
        pytest.param([], ["ERROR", "WARN", "INFO"], id="default_order"),
        pytest.param([OrderBy(TelemetryFieldKey("severity_text"), "desc")], ["WARN", "INFO", "ERROR"], id="group_key"),
        pytest.param([OrderBy(TelemetryFieldKey("count()"), "desc"), OrderBy(TelemetryFieldKey("severity_text"), "asc")], ["ERROR", "INFO", "WARN"], id="aggregation_then_group_key"),
    ],
)
def test_logs_time_series_limit_ranks_groups_by_order_keys(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    order: list[OrderBy],
    expected_severities: list[str],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    start = now - timedelta(minutes=2)
    # Maximum over the window: ERROR 10, WARN 8, INFO 6. Average of the two minutes: WARN 8, INFO 6, ERROR 5.
    # Every severity has two logs, so count() ties.
    durations = {"ERROR": [10, 0], "INFO": [6, 6], "WARN": [8, 8]}
    insert_logs(
        [
            Logs(
                timestamp=start + timedelta(minutes=minute, seconds=10),
                severity_text=severity,
                attributes={"duration": duration},
                body=f"{severity} request {minute}",
            )
            for severity, values in durations.items()
            for minute, duration in enumerate(values)
        ]
    )

    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        start_ms=int(start.timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=RequestType.TIME_SERIES,
        queries=[
            BuilderQuery(
                signal="logs",
                aggregations=[Aggregation("max(duration)"), Aggregation("count()")],
                group_by=[TelemetryFieldKey("severity_text")],
                order=order,
                step_interval=60,
                limit=3,
            ).to_dict()
        ],
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert [series["labels"][0]["value"] for series in get_all_series(response.json(), "A")] == expected_severities
