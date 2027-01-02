from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.metrics import Metrics, MetricsBufferTimeSeries, MetricsReducedTimeSeries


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


def test_metric_metadata_of_reporting_metric_under_reduction_rule(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_buffer_metrics: Callable[..., None],
    insert_reduced_metrics: Callable[..., None],
) -> None:
    """A reporting metric under a reduction rule has its original series in
    time_series_v4_buffer and its reduced series in time_series_v4_reduced.
    The original series must win."""
    metric_name = "test_reduction_metadata_buffer_and_reduced"
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)

    reduced_series = MetricsBufferTimeSeries(
        metric_name=metric_name,
        labels={"service": "checkout"},
        timestamp=now - timedelta(minutes=5),
        is_reduced=True,
        temporality="Delta",
        description="reduced cpu seconds",
        unit="s",
        type_="Sum",
        is_monotonic=True,
    )
    insert_buffer_metrics(
        [
            reduced_series,
            MetricsBufferTimeSeries(
                metric_name=metric_name,
                labels={"service": "checkout", "pod": "checkout-pod-0"},
                timestamp=now - timedelta(minutes=5),
                reduced_fingerprint=reduced_series.fingerprint,
                temporality="Cumulative",
                description="original cpu seconds",
                unit="s",
                type_="Sum",
                is_monotonic=True,
            ),
        ],
        [],
    )
    insert_reduced_metrics(
        [
            MetricsReducedTimeSeries(
                metric_name=metric_name,
                kept_labels={"service": "checkout"},
                timestamp=now - timedelta(minutes=5),
                temporality="Cumulative",
                description="reduced cpu seconds",
                unit="s",
                type_="Sum",
                is_monotonic=True,
            )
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
    assert data["description"] == "original cpu seconds", f"expected the original description, got {data}"
    assert data["temporality"] == "cumulative", f"expected the original cumulative temporality, got {data}"


def test_metric_metadata_of_metric_present_in_raw_and_reduced_tables(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_metrics: Callable[[list[Metrics]], None],
    insert_reduced_metrics: Callable[..., None],
) -> None:
    """A metric that got a reduction rule later has older rows in time_series_v4
    and newer rows in time_series_v4_reduced. The raw rows must win."""
    metric_name = "test_reduction_metadata_raw_and_reduced"
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)

    insert_metrics(
        [
            Metrics(
                metric_name=metric_name,
                labels={"service": "checkout", "pod": "checkout-pod-0"},
                timestamp=now - timedelta(minutes=30),
                value=1.0,
                temporality="Cumulative",
                description="raw cpu seconds",
                unit="s",
                type_="Sum",
                is_monotonic=True,
            )
        ]
    )
    insert_reduced_metrics(
        [
            MetricsReducedTimeSeries(
                metric_name=metric_name,
                kept_labels={"service": "checkout"},
                timestamp=now - timedelta(minutes=5),
                temporality="Cumulative",
                description="reduced cpu seconds",
                unit="s",
                type_="Sum",
                is_monotonic=True,
            )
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
    assert data["description"] == "raw cpu seconds", f"expected the raw description, got {data}"
    assert data["temporality"] == "cumulative", f"expected the raw cumulative temporality, got {data}"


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
