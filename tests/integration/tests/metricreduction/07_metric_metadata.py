from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.metrics import MetricsReducedTimeSeries


def test_metric_metadata_of_metric_present_only_in_reduced_table(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_reduced_metrics: Callable[..., None],
) -> None:
    """A metric under a reduction rule has no rows in time_series_v4, only in
    time_series_v4_reduced. Its metadata must still be returned."""
    metric_name = "test_reduction_metadata_reduced_only"
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)

    insert_reduced_metrics(
        [
            MetricsReducedTimeSeries(
                metric_name=metric_name,
                kept_labels={"service": service},
                timestamp=now - timedelta(minutes=5),
                temporality="Cumulative",
                description="cpu seconds",
                unit="s",
                type_="Sum",
                is_monotonic=True,
            )
            for service in ["checkout", "payments"]
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/metrics/metadata"),
        params={"metricName": metric_name},
        headers={"authorization": f"Bearer {token}"},
        timeout=30,
    )

    assert response.status_code == HTTPStatus.OK, f"expected 200, got {response.status_code}: {response.text}"

    data = response.json()["data"]
    assert data["type"] == "sum", f"expected type sum, got {data}"
    assert data["unit"] == "s", f"expected unit s, got {data}"
    assert data["description"] == "cpu seconds", f"expected description 'cpu seconds', got {data}"
    assert data["temporality"] == "delta", f"expected the stored delta temporality, got {data}"
    assert data["isMonotonic"] is True, f"expected isMonotonic true, got {data}"


def test_metric_metadata_of_unknown_metric_is_not_found(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/metrics/metadata"),
        params={"metricName": "test_reduction_metadata_never_reported"},
        headers={"authorization": f"Bearer {token}"},
        timeout=30,
    )

    assert response.status_code == HTTPStatus.NOT_FOUND, f"expected 404, got {response.status_code}: {response.text}"
