from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus
from uuid import uuid4

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.logs import Logs
from fixtures.querier import (
    build_aggregation,
    build_formula_query,
    build_group_by_field,
    build_order_by,
    build_scalar_query,
    get_all_series,
    index_series_by_label,
    make_query_request,
)

MINUTE = timedelta(minutes=1)


def test_limited_group_by_partial_hit_matches_no_cache(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    """
    The two halves have different winners, so a limit applied per cached
    piece returns the union of both instead of the window's top two.
    """
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # the cache outlives the run, so a fixed filter would serve the previous
    # run's points back to this one
    run = uuid4().hex[:8]
    head_start = now - 60 * MINUTE
    insert_logs(
        [
            Logs(
                timestamp=head_start + minute * MINUTE + timedelta(seconds=1 + i),
                resources={"service.name": service},
                attributes={"run": run},
                body=f"{service} {minute} {i}",
            )
            for minute in range(40)
            for service, count in (("svc-a", 10 if minute < 20 else 1), ("svc-b", 8 if minute < 20 else 1), ("svc-c", 1 if minute < 20 else 10), ("svc-d", 1 if minute < 20 else 8))
            for i in range(count)
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query = build_scalar_query(
        name="A",
        signal="logs",
        aggregations=[build_aggregation("count()")],
        group_by=[build_group_by_field("service.name", "string", "resource")],
        order=[build_order_by("count()", "desc")],
        limit=2,
        filter_expression=f"run = '{run}'",
        step_interval=60,
    )
    head_start_ms = int(head_start.timestamp() * 1000)
    head_end_ms = int((head_start + 20 * MINUTE).timestamp() * 1000)
    tail_end_ms = int((head_start + 40 * MINUTE).timestamp() * 1000)

    warm = make_query_request(signoz, token, head_start_ms, head_end_ms, [query], no_cache=False)
    assert warm.status_code == HTTPStatus.OK, warm.text
    cached = make_query_request(signoz, token, head_start_ms, tail_end_ms, [query], no_cache=False)
    assert cached.status_code == HTTPStatus.OK, cached.text
    fresh = make_query_request(signoz, token, head_start_ms, tail_end_ms, [query], no_cache=True)
    assert fresh.status_code == HTTPStatus.OK, fresh.text

    for response in (cached, fresh):
        assert [item["labels"][0]["value"] for item in get_all_series(response.json(), "A")] == ["svc-a", "svc-c"]

    fresh_points = {service: {point["timestamp"]: point["value"] for point in series["values"]} for service, series in index_series_by_label(get_all_series(fresh.json(), "A"), "service.name").items()}
    assert set(fresh_points) == {"svc-a", "svc-c"}, fresh_points
    assert {service: len(points) for service, points in fresh_points.items()} == {"svc-a": 40, "svc-c": 40}

    cached_points = {service: {point["timestamp"]: point["value"] for point in series["values"]} for service, series in index_series_by_label(get_all_series(cached.json(), "A"), "service.name").items()}
    assert cached_points == fresh_points


def test_limited_group_by_shrunk_window_matches_no_cache(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    """
    svc-a wins the full window and svc-b wins its second half, so a cache
    that keeps the window's winner serves the wrong series for the half.
    """
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # the cache outlives the run, so a fixed filter would serve the previous
    # run's points back to this one
    run = uuid4().hex[:8]
    start = now - 40 * MINUTE
    insert_logs(
        [
            Logs(
                timestamp=start + minute * MINUTE + timedelta(seconds=1 + i),
                resources={"service.name": service},
                attributes={"run": run},
                body=f"{service} {minute} {i}",
            )
            for minute in range(10)
            for service, count in (("svc-a", 20 if minute < 5 else 1), ("svc-b", 1 if minute < 5 else 10))
            for i in range(count)
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query = build_scalar_query(
        name="A",
        signal="logs",
        aggregations=[build_aggregation("count()")],
        group_by=[build_group_by_field("service.name", "string", "resource")],
        order=[build_order_by("count()", "desc")],
        limit=1,
        filter_expression=f"run = '{run}'",
        step_interval=60,
    )
    start_ms = int(start.timestamp() * 1000)
    middle_ms = int((start + 5 * MINUTE).timestamp() * 1000)
    end_ms = int((start + 10 * MINUTE).timestamp() * 1000)

    warm = make_query_request(signoz, token, start_ms, end_ms, [query], no_cache=False)
    assert warm.status_code == HTTPStatus.OK, warm.text
    cached = make_query_request(signoz, token, middle_ms, end_ms, [query], no_cache=False)
    assert cached.status_code == HTTPStatus.OK, cached.text
    fresh = make_query_request(signoz, token, middle_ms, end_ms, [query], no_cache=True)
    assert fresh.status_code == HTTPStatus.OK, fresh.text

    fresh_points = {service: {point["timestamp"]: point["value"] for point in series["values"]} for service, series in index_series_by_label(get_all_series(fresh.json(), "A"), "service.name").items()}
    assert set(fresh_points) == {"svc-b"}, fresh_points
    assert sorted(fresh_points["svc-b"].values()) == [10] * 5, fresh_points

    cached_points = {service: {point["timestamp"]: point["value"] for point in series["values"]} for service, series in index_series_by_label(get_all_series(cached.json(), "A"), "service.name").items()}
    assert cached_points == fresh_points


def test_unlimited_group_by_missing_and_empty_attribute_preserves_cached_points(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    start = datetime.now(tz=UTC).replace(second=0, microsecond=0) - 60 * MINUTE
    run = uuid4().hex
    insert_logs([Logs(timestamp=start + timedelta(seconds=i), attributes={"run": run, **attrs}, body=f"request {i}") for i, attrs in enumerate([{}, {}, {}, {"region": ""}, {"region": ""}], start=1)])
    query = build_scalar_query(
        name="A",
        signal="logs",
        aggregations=[build_aggregation("count()")],
        group_by=[build_group_by_field("region", "string", "attribute")],
        filter_expression=f"run = '{run}'",
        step_interval=60,
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int(start.timestamp() * 1000)
    end_ms = int((start + 10 * MINUTE).timestamp() * 1000)

    for no_cache in (True, False, False):
        response = make_query_request(signoz, token, start_ms, end_ms, [query], no_cache=no_cache)
        assert response.status_code == HTTPStatus.OK, response.text
        series = get_all_series(response.json(), "A")
        assert len(series) == 1
        assert series[0]["labels"][0]["value"] == ""
        assert sorted((point["timestamp"], point["value"]) for point in series[0]["values"]) == [(start_ms, 2), (start_ms, 3)]


def test_formula_matches_missing_groups_across_limits(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
) -> None:
    start = datetime.now(tz=UTC).replace(second=0, microsecond=0) - 60 * MINUTE
    run = uuid4().hex
    insert_logs([Logs(timestamp=start + minute * MINUTE + timedelta(seconds=1), attributes={"run": run, "duration": duration + minute, **attrs}, body=f"request {duration}") for minute in (0, 10) for duration, attrs in [(7, {}), (3, {"region": ""}), (1, {"region": "<nil>"})]])
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    queries = [
        build_scalar_query(
            name=name,
            signal="logs",
            aggregations=[build_aggregation("max(duration)")],
            group_by=[build_group_by_field("region", "string", "attribute")],
            filter_expression=f"run = '{run}'",
            step_interval=60,
            limit=limit,
        )
        for name, limit in [("A", 3), ("B", None)]
    ]
    queries.append(build_formula_query("F1", "A + B"))
    start_ms = int(start.timestamp() * 1000)
    # A standalone query can already have cached NULL and "" together.
    warm = make_query_request(signoz, token, start_ms, start_ms + 20 * 60_000, [queries[1]], no_cache=False)
    assert warm.status_code == HTTPStatus.OK, warm.text
    assert len(get_all_series(warm.json(), "B")) == 2

    for minutes, no_cache in [(20, True), (10, False), (20, False), (20, False)]:
        response = make_query_request(signoz, token, start_ms, start_ms + minutes * 60_000, queries, no_cache=no_cache)
        assert response.status_code == HTTPStatus.OK, response.text
        series = get_all_series(response.json(), "F1")
        expected = [("", 14), ("", 6), ("<nil>", 2)]
        assert [(item["labels"][0]["value"], sorted(point["value"] for point in item["values"])) for item in series] == [(region, [value] if minutes == 10 else [value, value + 20]) for region, value in expected]
