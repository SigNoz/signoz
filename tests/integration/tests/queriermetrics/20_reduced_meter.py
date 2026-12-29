from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.meter import MeterSample
from fixtures.querier import (
    build_builder_query,
    get_series_values,
    make_query_request,
)


def test_datapoint_count_includes_reduced_rows(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_meter_samples: Callable[[list[MeterSample]], None],
    insert_reduced_meter_samples: Callable[[list[MeterSample]], None],
) -> None:
    """
    Tests:
    1. The indexed data point count adds the reduced count of an hour, which
       reduced_samples stamps two hours after the hour starts.
    """
    hour = datetime.now(tz=UTC).replace(minute=0, second=0, microsecond=0) - timedelta(hours=4)
    insert_meter_samples(
        [
            MeterSample(
                "signoz.meter.metric.datapoint.count",
                {"service.name": "reduced-count-svc"},
                hour + timedelta(hours=1),
                100.0,
            )
        ]
    )
    insert_reduced_meter_samples([MeterSample("signoz.meter.metric.datapoint.count", {"service.name": "reduced-count-svc"}, hour, 25)])

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query = build_builder_query(
        "A",
        "signoz.meter.metric.datapoint.count",
        "sum",
        "sum",
        source="meter",
        temporality="delta",
        step_interval=3600,
    )
    start_ms = int(hour.timestamp() * 1000)
    end_ms = int((hour + timedelta(hours=4)).timestamp() * 1000)

    response = make_query_request(signoz, token, start_ms, end_ms, [query])
    assert response.status_code == HTTPStatus.OK

    values = get_series_values(response.json(), "A")
    assert sum(value["value"] for value in values) == 125, f"indexed plus reduced data points: {values}"


@pytest.mark.parametrize(
    "metric_params",
    [
        pytest.param({"metricName": "signoz.meter.metric.datapoint.count"}, id="datapoint_count"),
        pytest.param({}, id="no_metric"),
        pytest.param({"metricNamespace": "signoz.meter.metric"}, id="meter_namespace"),
    ],
)
def test_reduced_label_in_meter_keys_and_values(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_reduced_meter_samples: Callable[[list[MeterSample]], None],
    metric_params: dict[str, str],
) -> None:
    """
    Tests:
    1. Meter key and value suggestions list signoz.metric.reduced and its value, true.
    """
    hour = datetime.now(tz=UTC).replace(minute=0, second=0, microsecond=0) - timedelta(hours=3)
    insert_reduced_meter_samples([MeterSample("signoz.meter.metric.datapoint.count", {"service.name": "reduced-label-svc"}, hour, 10)])

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v1/fields/keys"),
        timeout=5,
        headers={"authorization": f"Bearer {token}"},
        params={"signal": "metrics", "source": "meter", "searchText": "reduced", **metric_params},
    )
    assert response.status_code == HTTPStatus.OK
    assert "signoz.metric.reduced" in response.json()["data"]["keys"]

    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v1/fields/values"),
        timeout=5,
        headers={"authorization": f"Bearer {token}"},
        params={"signal": "metrics", "source": "meter", "name": "signoz.metric.reduced", "searchText": "", **metric_params},
    )
    assert response.status_code == HTTPStatus.OK
    assert response.json()["data"]["values"]["stringValues"] == ["true"]
