from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.traces import TraceIdGenerator, Traces, TracesStatusCode


@pytest.mark.parametrize(
    "alpha_spans, beta_spans, alpha_pointer, beta_pointer, expected_ms",
    [
        pytest.param([(0, 80), (100, 10)], [(150, 30)], "end", "start", 70, id="sequential_repeats"),
        pytest.param([(0, 80), (10, 10)], [(150, 30)], "end", "start", 70, id="overlapping_repeats"),
        pytest.param([(0, 80), (0, 10)], [(150, 30)], "end", "start", 140, id="equal_starts"),
        pytest.param([(0, 80), (100, 10)], [(150, 30), (190, 5)], "end", "end", 100, id="repeats_at_both_ends"),
        pytest.param([(0, 80)], [(150, 30)], "end", "start", 70, id="single_matching_span"),
        pytest.param([(0, 80), (100, 10)], [(150, 30)], "start", "start", 150, id="start_anchors_unchanged"),
        pytest.param([(0, 0), (100, 10)], [(150, 30)], "end", "start", 150, id="zero_duration"),
    ],
)
def test_funnel_latency_uses_the_matching_span_end(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    alpha_spans: list[tuple[int, int]],
    beta_spans: list[tuple[int, int]],
    alpha_pointer: str,
    beta_pointer: str,
    expected_ms: int,
) -> None:
    start = datetime.now(tz=UTC).replace(microsecond=0) - timedelta(seconds=10)
    trace_id = TraceIdGenerator.trace_id()
    alpha_service = f"funnel-alpha-{trace_id[:8]}"
    beta_service = f"funnel-beta-{trace_id[:8]}"

    insert_traces(
        [
            Traces(
                timestamp=start + timedelta(milliseconds=offset),
                duration=timedelta(milliseconds=duration),
                trace_id=trace_id,
                span_id=TraceIdGenerator.span_id(),
                name=name,
                resources={"service.name": service},
                status_code=status_code,
            )
            for service, name, spans, status_code in [
                (alpha_service, "alpha", alpha_spans, TracesStatusCode.STATUS_CODE_ERROR),
                (beta_service, "beta", beta_spans, TracesStatusCode.STATUS_CODE_OK),
            ]
            for offset, duration in spans
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "start_time": int((start - timedelta(seconds=1)).timestamp()) * 10**9,
        "end_time": int((start + timedelta(seconds=1)).timestamp()) * 10**9,
        "step_start": 1,
        "step_end": 2,
        "steps": [
            {"step_order": 1, "service_name": alpha_service, "span_name": "alpha", "latency_pointer": alpha_pointer, "has_errors": False},
            {"step_order": 2, "service_name": beta_service, "span_name": "beta", "latency_pointer": beta_pointer, "has_errors": False},
        ],
    }

    for endpoint in ("overview", "steps/overview", "slow-traces", "error-traces"):
        response = requests.post(signoz.self.host_configs["8080"].get(f"/api/v1/trace-funnels/analytics/{endpoint}"), headers=headers, json=payload, timeout=10)
        assert response.status_code == HTTPStatus.OK, response.text
        rows = response.json()["data"]
        assert len(rows) == 1
        row = rows[0]["data"]
        if endpoint in ("overview", "steps/overview"):
            assert row["conversion_rate"] == 100
            assert row["avg_duration"] == pytest.approx(expected_ms)
            assert row["latency"] == pytest.approx(expected_ms)
        else:
            assert row["trace_id"] == trace_id
            assert float(row["duration_ms"]) == pytest.approx(expected_ms)
