from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.logs import Logs
from fixtures.querier import (
    build_aggregation,
    build_group_by_field,
    build_scalar_query,
    get_all_series,
    make_query_request,
)


@pytest.mark.parametrize("no_cache", [True, False])
def test_series_with_swapped_label_values_stay_apart(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    no_cache: bool,
) -> None:
    """
    a calling b and b calling a have the same set of label values, but are two series.
    """
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    start = now - timedelta(minutes=30)
    counts = {("a", "b"): 3, ("b", "a"): 5}
    insert_logs(
        [
            Logs(
                timestamp=start + timedelta(minutes=5, seconds=i),
                resources={"service.name": "swapped"},
                attributes={"client": client, "server": server},
                body=f"{client} to {server} {i}",
            )
            for (client, server), count in counts.items()
            for i in range(count)
        ]
    )
    query = build_scalar_query(
        name="A",
        signal="logs",
        aggregations=[build_aggregation("count()")],
        group_by=[build_group_by_field("client", "string", "attribute"), build_group_by_field("server", "string", "attribute")],
        filter_expression="service.name = 'swapped'",
        step_interval=60,
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    # with the cache on, the second request is answered from it
    for _ in range(2):
        response = make_query_request(signoz, token, int(start.timestamp() * 1000), int(now.timestamp() * 1000), [query], no_cache=no_cache)
        assert response.status_code == HTTPStatus.OK, response.text

        actual = {}
        for series in get_all_series(response.json(), "A"):
            labels = {label["key"]["name"]: label["value"] for label in series["labels"]}
            actual[(labels["client"], labels["server"])] = sum(point["value"] for point in series["values"])
        assert actual == counts
