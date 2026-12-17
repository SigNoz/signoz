import re
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.fs import get_testdata_file_path
from fixtures.logs import Logs
from fixtures.traces import Traces

ENDPOINT = "/api/v1/changes"
OVERLAYS_ENDPOINT = "/api/v1/overlays"
BASELINE_OFFSET = timedelta(hours=3)
ALL_MARKERS = {("checkout", "1.1.0"), ("cart", "2.0.0"), ("worker", "3.0.0"), ("api", "6.0.0")}
EVENT_FIELDS = {
    "status": "deployment.status",
    "deploymentId": "deployment.id",
    "vcsRevision": "vcs.ref.head.revision",
    "vcsRefName": "vcs.ref.head.name",
    "vcsRepositoryUrl": "vcs.repository.url.full",
    "pipelineRunUrl": "cicd.pipeline.run.url.full",
}


def _body(now: datetime, **overrides) -> dict:
    body = {
        "kind": "deployment",
        "start": int((now - timedelta(hours=1)).timestamp() * 1000),
        "end": int(now.timestamp() * 1000),
        "limit": 50,
    }
    body.update(overrides)
    return body


def _insert_data(now: datetime, insert_traces, insert_logs) -> tuple[list[Traces], list[Logs]]:
    traces = Traces.load_from_file(get_testdata_file_path("changes/traces.jsonl"), base_time=now - BASELINE_OFFSET)
    logs = Logs.load_from_file(get_testdata_file_path("changes/logs.jsonl"), base_time=now - BASELINE_OFFSET)
    insert_traces(traces)
    insert_logs(logs)
    return traces, logs


def test_changes_detected_and_merged(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token,
    insert_traces,
    insert_logs,
) -> None:
    now = datetime.now(tz=UTC).replace(microsecond=0)
    traces, logs = _insert_data(now, insert_traces, insert_logs)

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(ENDPOINT),
        headers={"authorization": f"Bearer {token}"},
        json=_body(now),
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]

    expected = [
        ("checkout", "1.1.0", "logs"),
        ("cart", "2.0.0", "traces"),
        ("worker", "3.0.0", "traces"),
        ("api", "6.0.0", "logs"),
    ]
    assert [(r["spec"]["service"], r["spec"]["version"], r["spec"]["signal"]) for r in data["records"]] == expected
    assert data["total"] == len(expected)
    assert data["historyAvailableFrom"] == (int((now - BASELINE_OFFSET).timestamp()) // 1800 * 1800 + 1800) * 1000

    trace_of = {}
    for span in sorted(traces, key=lambda span: span.timestamp):
        trace_of.setdefault((span.resources_string["service.name"], span.resources_string["service.version"]), span)
    log_of = {}
    for log in sorted(logs, key=lambda log: log.timestamp):
        log_of.setdefault((log.resources_string["service.name"], log.resources_string["service.version"]), log)

    for record in data["records"]:
        assert record["kind"] == "deployment"
        spec = record["spec"]
        assert re.fullmatch(r"dep_[0-9a-f]{8}", spec["id"])
        key = (spec["service"], spec["version"])
        if spec["signal"] == "traces":
            span = trace_of[key]
            assert spec["firstSeen"] == int(span.timestamp.timestamp() * 1000)
            assert (spec["traceId"], spec["spanId"], spec["logId"]) == (span.trace_id, span.span_id, "")
            assert spec["eventName"] == ""
            assert {field: spec[field] for field in EVENT_FIELDS} == dict.fromkeys(EVENT_FIELDS, "")
        else:
            log = log_of[key]
            assert spec["firstSeen"] == int(log.timestamp) // 1_000_000
            assert (spec["traceId"], spec["spanId"], spec["logId"]) == ("", "", log.id)
            assert spec["eventName"] == log.event_name
            if log.event_name == "signoz.deployment":
                want = {field: log.attributes_string.get(attribute, "") for field, attribute in EVENT_FIELDS.items()}
                assert {field: spec[field] for field in EVENT_FIELDS} == want
            else:
                assert {field: spec[field] for field in EVENT_FIELDS} == dict.fromkeys(EVENT_FIELDS, "")

        assert spec["serviceAttribute"] in ("service.name", "aws.ecs.task.family", "aws.ecs.service.name", "faas.name")
        assert spec["versionAttribute"] in ("service.version", "aws.ecs.task.revision", "faas.version")
        assert "deployment.environment" not in spec["resourceAttributes"]
        assert "deployment.environment.name" not in spec["resourceAttributes"]
        assert spec["serviceAttribute"] not in spec["resourceAttributes"]
        assert spec["versionAttribute"] not in spec["resourceAttributes"]

    assert len({r["spec"]["id"] for r in data["records"]}) == len(expected)


@pytest.mark.parametrize(
    ("signals", "expected"),
    [
        pytest.param(["traces"], {("checkout", "1.1.0", "traces"), ("cart", "2.0.0", "traces"), ("worker", "3.0.0", "traces")}, id="traces_only"),
        pytest.param(["logs"], {("checkout", "1.1.0", "logs"), ("worker", "3.0.0", "logs"), ("api", "6.0.0", "logs")}, id="logs_only"),
    ],
)
def test_changes_signal_selection(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token,
    insert_traces,
    insert_logs,
    signals: list[str],
    expected: set[tuple[str, str, str]],
) -> None:
    now = datetime.now(tz=UTC).replace(microsecond=0)
    _insert_data(now, insert_traces, insert_logs)

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(ENDPOINT),
        headers={"authorization": f"Bearer {token}"},
        json=_body(now, signals=signals),
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]
    assert {(r["spec"]["service"], r["spec"]["version"], r["spec"]["signal"]) for r in data["records"]} == expected
    assert data["total"] == len(expected)


def test_changes_filter(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token,
    insert_traces,
    insert_logs,
) -> None:
    now = datetime.now(tz=UTC).replace(microsecond=0)
    _insert_data(now, insert_traces, insert_logs)

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(ENDPOINT),
        headers={"authorization": f"Bearer {token}"},
        json=_body(now, filter={"expression": "k8s.namespace.name = 'jobs'"}),
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]
    assert {(r["spec"]["service"], r["spec"]["version"]) for r in data["records"]} == {("worker", "3.0.0")}
    assert data["total"] == 1


def test_changes_missing_filter_key_warns_and_matches_nothing(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token,
    insert_traces,
    insert_logs,
) -> None:
    now = datetime.now(tz=UTC).replace(microsecond=0)
    _insert_data(now, insert_traces, insert_logs)

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(ENDPOINT),
        headers={"authorization": f"Bearer {token}"},
        json=_body(now, filter={"expression": "k8s.namespace.namee = 'jobs'"}),
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]
    assert data["records"] == []
    assert data["total"] == 0
    assert data["warning"] is not None
    assert "k8s.namespace.namee" in data["warning"]["message"]
    assert "traces" in data["warning"]["message"]
    assert "logs" in data["warning"]["message"]


@pytest.mark.parametrize(
    ("overrides", "expected"),
    [
        pytest.param({"offset": 1, "limit": 2}, [("cart", "2.0.0"), ("worker", "3.0.0")], id="offset_limit"),
        pytest.param({"limit": 2, "orderBy": {"key": {"name": "time"}, "direction": "desc"}}, [("api", "6.0.0"), ("worker", "3.0.0")], id="order_desc"),
        pytest.param({"limit": 5001}, None, id="limit_clamped"),
    ],
)
def test_changes_paging(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token,
    insert_traces,
    insert_logs,
    overrides: dict,
    expected: list[tuple[str, str]] | None,
) -> None:
    now = datetime.now(tz=UTC).replace(microsecond=0)
    _insert_data(now, insert_traces, insert_logs)

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(ENDPOINT),
        headers={"authorization": f"Bearer {token}"},
        json=_body(now, **overrides),
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]
    assert data["total"] == len(ALL_MARKERS)
    if expected is not None:
        assert [(r["spec"]["service"], r["spec"]["version"]) for r in data["records"]] == expected


def test_overlays_same_records_without_paging(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token,
    insert_traces,
    insert_logs,
) -> None:
    now = datetime.now(tz=UTC).replace(microsecond=0)
    _insert_data(now, insert_traces, insert_logs)

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(OVERLAYS_ENDPOINT),
        headers={"authorization": f"Bearer {token}"},
        json=_body(now, limit=2),
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]
    assert data["total"] == len(ALL_MARKERS)
    assert [(r["spec"]["service"], r["spec"]["version"]) for r in data["records"]] == [("checkout", "1.1.0"), ("cart", "2.0.0")]

    for rejected in ({"offset": 0}, {"orderBy": {"key": {"name": "time"}, "direction": "asc"}}):
        response = requests.post(
            signoz.self.host_configs["8080"].get(OVERLAYS_ENDPOINT),
            headers={"authorization": f"Bearer {token}"},
            json=_body(now, **rejected),
            timeout=5,
        )
        assert response.status_code == HTTPStatus.BAD_REQUEST, response.text


@pytest.mark.parametrize(
    ("overrides", "message"),
    [
        pytest.param({"kind": "release"}, "invalid kind", id="kind_unknown"),
        pytest.param({"start": "same"}, "must be less than end", id="start_equals_end"),
        pytest.param({"limit": None}, "limit must be greater than 0", id="limit_missing"),
        pytest.param({"signals": ["metrics"]}, "invalid signal", id="signal_unknown"),
    ],
)
def test_changes_validation_errors(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token,
    overrides: dict,
    message: str,
) -> None:
    now = datetime.now(tz=UTC).replace(microsecond=0)
    body = _body(now)
    for key, value in overrides.items():
        if value is None:
            body.pop(key)
        elif value == "same":
            body[key] = body["start"]
        else:
            body[key] = value

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    response = requests.post(
        signoz.self.host_configs["8080"].get(ENDPOINT),
        headers={"authorization": f"Bearer {token}"},
        json=body,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert message in response.json()["error"]["message"]
