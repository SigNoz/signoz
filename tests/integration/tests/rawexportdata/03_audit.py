import csv
import io
import json
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import requests

from fixtures import types
from fixtures.audit import (
    ALICE_CREATED_DASHBOARD,
    ALICE_UPDATED_DASHBOARD,
    ALICE_UPDATED_USER,
    SA_CREATED_ALERT_RULE,
    VIEWER_FAILED_DELETE_DASHBOARD,
    AuditLog,
    sample_audit_logs,
)
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.logs import Logs
from fixtures.querier import BuilderQuery, QueryRangeRequest, TelemetryFieldKey

EXPECTED_DEFAULT_CSV_HEADERS = [
    "timestamp",
    "id",
    "attributes",
    "body",
    "event_name",
    "resource",
    "scope",
    "severity_number",
    "severity_text",
    "span_id",
    "trace_flags",
    "trace_id",
]


def test_export_audit_logs_csv(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    """Export audit logs as CSV with default fields and verify all audit attributes are present."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_audit_logs(sample_audit_logs(now))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ns = int((now - timedelta(minutes=5)).timestamp() * 1e9)
    end_ns = int(now.timestamp() * 1e9)

    body = QueryRangeRequest(
        start=start_ns,
        end=end_ns,
        queries=[BuilderQuery(signal="logs", source="audit", name="A")],
    ).to_dict()

    response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data"),
        json=body,
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )

    assert response.status_code == HTTPStatus.OK
    assert response.headers["Content-Type"] == "text/csv"
    assert "attachment" in response.headers.get("Content-Disposition", "")

    reader = csv.DictReader(io.StringIO(response.text))
    assert reader.fieldnames == EXPECTED_DEFAULT_CSV_HEADERS

    rows = list(reader)
    assert len(rows) == 5

    # Default export order is timestamp DESC, id DESC.
    assert [json.loads(row["body"])["message"] for row in rows] == [
        ALICE_UPDATED_USER,
        SA_CREATED_ALERT_RULE,
        VIEWER_FAILED_DELETE_DASHBOARD,
        ALICE_UPDATED_DASHBOARD,
        ALICE_CREATED_DASHBOARD,
    ]
    assert rows[0]["event_name"] == "signoz.audit.update"

    first_attrs = json.loads(rows[0]["attributes"])
    assert first_attrs["signoz.principal.id"] == "user-001"
    assert first_attrs["signoz.principal.email"] == "alice@acme.com"
    assert first_attrs["signoz.audit.verb"] == "update"
    assert first_attrs["signoz.audit.action_category"] == "access_control"
    assert first_attrs["signoz.audit.outcome"] == "success"

    sa_attrs = json.loads(rows[1]["attributes"])
    assert sa_attrs["signoz.audit.fields_changed"] == 12
    assert isinstance(sa_attrs["signoz.audit.fields_changed"], int)
    assert json.loads(rows[3]["attributes"])["signoz.audit.fields_changed"] == 8
    assert json.loads(rows[4]["attributes"])["signoz.audit.fields_changed"] == 3

    first_resource = json.loads(rows[0]["resource"])
    assert first_resource["attributes"]["service.name"] == "signoz"
    assert first_resource["attributes"]["signoz.resource.kind"] == "user"
    assert first_resource["attributes"]["signoz.resource.id"] == "user-020"

    first_scope = json.loads(rows[0]["scope"])
    assert first_scope["name"] == "signoz.audit"
    assert first_scope["version"] == "2.0.0"


def test_export_audit_logs_jsonl(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    """Export audit logs as JSONL and verify each record carries full audit attributes."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_audit_logs(sample_audit_logs(now))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ns = int((now - timedelta(minutes=5)).timestamp() * 1e9)
    end_ns = int(now.timestamp() * 1e9)

    body = QueryRangeRequest(
        start=start_ns,
        end=end_ns,
        queries=[BuilderQuery(signal="logs", source="audit", name="A")],
    ).to_dict()

    response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
        json=body,
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )

    assert response.status_code == HTTPStatus.OK
    assert response.headers["Content-Type"] == "application/x-ndjson"
    assert "attachment" in response.headers.get("Content-Disposition", "")

    lines = response.text.strip().split("\n")
    assert len(lines) == 5

    records = [json.loads(line) for line in lines]
    assert [record["body"]["message"] for record in records] == [
        ALICE_UPDATED_USER,
        SA_CREATED_ALERT_RULE,
        VIEWER_FAILED_DELETE_DASHBOARD,
        ALICE_UPDATED_DASHBOARD,
        ALICE_CREATED_DASHBOARD,
    ]

    for record in records:
        assert set(record.keys()) == set(EXPECTED_DEFAULT_CSV_HEADERS)

    assert records[0]["attributes"]["signoz.audit.action_category"] == "access_control"
    assert records[0]["resource"]["attributes"]["signoz.resource.kind"] == "user"
    assert records[1]["attributes"]["signoz.principal.type"] == "service_account"
    assert records[1]["attributes"]["signoz.audit.fields_changed"] == 12
    assert isinstance(records[1]["attributes"]["signoz.audit.fields_changed"], int)
    assert records[2]["attributes"]["signoz.audit.outcome"] == "failure"
    assert records[2]["attributes"]["exception.type"] == "forbidden"
    assert records[3]["attributes"]["signoz.audit.fields_changed"] == 8
    assert records[4]["attributes"]["signoz.audit.fields_changed"] == 3


def test_export_audit_logs_with_filter(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    """Export audit logs filtered by resource kind and audit outcome."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_audit_logs(sample_audit_logs(now))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ns = int((now - timedelta(minutes=5)).timestamp() * 1e9)
    end_ns = int(now.timestamp() * 1e9)

    body = QueryRangeRequest(
        start=start_ns,
        end=end_ns,
        queries=[
            BuilderQuery(
                signal="logs",
                source="audit",
                name="A",
                filter_expression="signoz.resource.kind = 'dashboard' AND signoz.audit.outcome = 'failure'",
            )
        ],
    ).to_dict()

    response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
        json=body,
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )

    assert response.status_code == HTTPStatus.OK
    lines = response.text.strip().split("\n")
    assert len(lines) == 1

    record = json.loads(lines[0])
    assert record["body"]["message"] == VIEWER_FAILED_DELETE_DASHBOARD
    assert record["attributes"]["signoz.principal.email"] == "viewer@acme.com"
    assert record["attributes"]["signoz.audit.verb"] == "delete"
    assert record["resource"]["attributes"]["signoz.resource.id"] == "dash-001"


def test_export_audit_logs_with_select_fields(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    """Export audit logs with explicit selectFields into flat CSV columns and JSONL records."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_audit_logs(sample_audit_logs(now))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ns = int((now - timedelta(minutes=5)).timestamp() * 1e9)
    end_ns = int(now.timestamp() * 1e9)

    body = QueryRangeRequest(
        start=start_ns,
        end=end_ns,
        queries=[
            BuilderQuery(
                signal="logs",
                source="audit",
                name="A",
                filter_expression="signoz.audit.action_category = 'access_control'",
                select_fields=[
                    TelemetryFieldKey("event_name", "string", "log"),
                    TelemetryFieldKey("body", "string", "log"),
                    TelemetryFieldKey("signoz.principal.email", "string", "attribute"),
                    TelemetryFieldKey("signoz.audit.verb", "string", "attribute"),
                    TelemetryFieldKey("signoz.resource.kind", "string", "resource"),
                ],
            )
        ],
    ).to_dict()

    response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=csv"),
        json=body,
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )

    assert response.status_code == HTTPStatus.OK
    reader = csv.DictReader(io.StringIO(response.text))
    assert reader.fieldnames == [
        "timestamp",
        "id",
        "body",
        "event_name",
        "signoz.audit.verb",
        "signoz.principal.email",
        "signoz.resource.kind",
    ]
    rows = list(reader)
    assert len(rows) == 1

    row = rows[0]
    assert row["event_name"] == "signoz.audit.update"
    assert row["body"] == ALICE_UPDATED_USER
    assert row["signoz.principal.email"] == "alice@acme.com"
    assert row["signoz.audit.verb"] == "update"
    assert row["signoz.resource.kind"] == "user"

    jsonl_response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
        json=body,
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )

    assert jsonl_response.status_code == HTTPStatus.OK
    assert jsonl_response.headers["Content-Type"] == "application/x-ndjson"
    jsonl_lines = jsonl_response.text.strip().split("\n")
    assert len(jsonl_lines) == 1

    record = json.loads(jsonl_lines[0])
    assert set(record.keys()) == {
        "timestamp",
        "id",
        "event_name",
        "body",
        "signoz.principal.email",
        "signoz.audit.verb",
        "signoz.resource.kind",
    }
    assert record["event_name"] == "signoz.audit.update"
    assert record["body"] == ALICE_UPDATED_USER
    assert record["signoz.principal.email"] == "alice@acme.com"
    assert record["signoz.audit.verb"] == "update"
    assert record["signoz.resource.kind"] == "user"


def test_export_audit_logs_with_limit_and_offset(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    """Export audit logs across multiple limit/offset pages without overlap or gaps."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_audit_logs(sample_audit_logs(now))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ns = int((now - timedelta(minutes=5)).timestamp() * 1e9)
    end_ns = int(now.timestamp() * 1e9)

    collected_ids: list[str] = []
    collected_messages: list[str] = []
    for offset, expected_count in [(0, 2), (2, 2), (4, 1)]:
        body = QueryRangeRequest(
            start=start_ns,
            end=end_ns,
            queries=[
                BuilderQuery(
                    signal="logs",
                    source="audit",
                    name="A",
                    limit=2,
                    offset=offset,
                )
            ],
        ).to_dict()

        response = requests.post(
            signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
            json=body,
            timeout=30,
            headers={
                "authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
        )
        assert response.status_code == HTTPStatus.OK
        lines = response.text.strip().split("\n")
        assert len(lines) == expected_count
        page_records = [json.loads(line) for line in lines]
        collected_ids.extend(record["id"] for record in page_records)
        collected_messages.extend(record["body"]["message"] for record in page_records)

    assert len(collected_ids) == len(set(collected_ids)) == 5
    assert collected_messages == [
        ALICE_UPDATED_USER,
        SA_CREATED_ALERT_RULE,
        VIEWER_FAILED_DELETE_DASHBOARD,
        ALICE_UPDATED_DASHBOARD,
        ALICE_CREATED_DASHBOARD,
    ]

    past_end_body = QueryRangeRequest(
        start=start_ns,
        end=end_ns,
        queries=[BuilderQuery(signal="logs", source="audit", name="A", limit=2, offset=10)],
    ).to_dict()
    empty_response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
        json=past_end_body,
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    assert empty_response.status_code == HTTPStatus.OK
    assert empty_response.text.strip() == ""


def test_export_audit_logs_filter_with_pagination(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    """Filtered audit exports paginate across time buckets with disjoint CSV and JSONL pages."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_audit_logs(
        [
            AuditLog(
                timestamp=now - timedelta(hours=3),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard", "signoz.resource.id": "dash-1"},
                attributes={
                    "signoz.principal.email": "alice@acme.com",
                    "signoz.audit.verb": "create",
                    "signoz.audit.outcome": "success",
                    "signoz.audit.fields_changed": 1,
                },
                body="alice event 1",
                event_name="signoz.audit.create",
            ),
            AuditLog(
                timestamp=now - timedelta(hours=2),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard", "signoz.resource.id": "dash-2"},
                attributes={
                    "signoz.principal.email": "alice@acme.com",
                    "signoz.audit.verb": "update",
                    "signoz.audit.outcome": "success",
                    "signoz.audit.fields_changed": 2,
                },
                body="alice event 2",
                event_name="signoz.audit.update",
            ),
            AuditLog(
                timestamp=now - timedelta(hours=1, minutes=15),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard", "signoz.resource.id": "dash-x"},
                attributes={
                    "signoz.principal.email": "bob@acme.com",
                    "signoz.audit.verb": "delete",
                    "signoz.audit.outcome": "success",
                },
                body="bob excluded event",
                event_name="signoz.audit.delete",
            ),
            AuditLog(
                timestamp=now - timedelta(minutes=30),
                resources={"service.name": "signoz", "signoz.resource.kind": "alert-rule", "signoz.resource.id": "alert-3"},
                attributes={
                    "signoz.principal.email": "alice@acme.com",
                    "signoz.audit.verb": "create",
                    "signoz.audit.outcome": "success",
                    "signoz.audit.fields_changed": 3,
                },
                body="alice event 3",
                event_name="signoz.audit.create",
            ),
            AuditLog(
                timestamp=now - timedelta(minutes=5),
                resources={"service.name": "signoz", "signoz.resource.kind": "alert-rule", "signoz.resource.id": "alert-4"},
                attributes={
                    "signoz.principal.email": "alice@acme.com",
                    "signoz.audit.verb": "update",
                    "signoz.audit.outcome": "success",
                    "signoz.audit.fields_changed": 4,
                },
                body="alice event 4",
                event_name="signoz.audit.update",
            ),
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ns = int((now - timedelta(hours=4)).timestamp() * 1e9)
    end_ns = int(now.timestamp() * 1e9)
    filter_expr = "signoz.principal.email = 'alice@acme.com'"
    expected_messages = ["alice event 4", "alice event 3", "alice event 2", "alice event 1"]

    jsonl_page_ids: list[set[str]] = []
    jsonl_messages: list[str] = []
    for offset in (0, 2):
        body = QueryRangeRequest(
            start=start_ns,
            end=end_ns,
            queries=[
                BuilderQuery(
                    signal="logs",
                    source="audit",
                    name="A",
                    filter_expression=filter_expr,
                    limit=2,
                    offset=offset,
                )
            ],
        ).to_dict()
        resp = requests.post(
            signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
            json=body,
            timeout=30,
            headers={
                "authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
        )
        assert resp.status_code == HTTPStatus.OK
        records = [json.loads(line) for line in resp.text.strip().split("\n")]
        assert len(records) == 2
        jsonl_page_ids.append({record["id"] for record in records})
        jsonl_messages.extend(record["body"]["message"] for record in records)

    assert jsonl_page_ids[0].isdisjoint(jsonl_page_ids[1])
    assert jsonl_messages == expected_messages

    csv_page_ids: list[set[str]] = []
    csv_messages: list[str] = []
    for offset in (0, 2):
        body = QueryRangeRequest(
            start=start_ns,
            end=end_ns,
            queries=[
                BuilderQuery(
                    signal="logs",
                    source="audit",
                    name="A",
                    filter_expression=filter_expr,
                    limit=2,
                    offset=offset,
                )
            ],
        ).to_dict()
        resp = requests.post(
            signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=csv"),
            json=body,
            timeout=30,
            headers={
                "authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
        )
        assert resp.status_code == HTTPStatus.OK
        reader = csv.DictReader(io.StringIO(resp.text))
        assert reader.fieldnames == EXPECTED_DEFAULT_CSV_HEADERS
        rows = list(reader)
        assert len(rows) == 2
        csv_page_ids.append({row["id"] for row in rows})
        csv_messages.extend(json.loads(row["body"])["message"] for row in rows)

    assert csv_page_ids[0].isdisjoint(csv_page_ids[1])
    assert csv_messages == expected_messages
    assert csv_page_ids == jsonl_page_ids

    empty_resp = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=csv"),
        json=QueryRangeRequest(
            start=start_ns,
            end=end_ns,
            queries=[
                BuilderQuery(
                    signal="logs",
                    source="audit",
                    name="A",
                    filter_expression=filter_expr,
                    limit=2,
                    offset=4,
                )
            ],
        ).to_dict(),
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    assert empty_resp.status_code == HTTPStatus.OK
    assert empty_resp.text.strip() == ""


def test_export_audit_logs_across_chunk_size_boundary(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    """Single audit export crossing the 5,000-row ChunkSize boundary returns every row uniquely."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    total_rows = 5005
    insert_audit_logs(
        [
            AuditLog(
                timestamp=now - timedelta(seconds=i),
                resources={
                    "service.name": "signoz",
                    "signoz.resource.kind": "dashboard",
                    "signoz.resource.id": f"dash-{i}",
                },
                attributes={
                    "signoz.principal.email": "alice@acme.com",
                    "signoz.audit.verb": "update",
                    "signoz.audit.outcome": "success",
                },
                body=f"audit event {i}",
                event_name="signoz.audit.update",
            )
            for i in range(1, total_rows + 1)
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ns = int((now - timedelta(hours=2)).timestamp() * 1e9)
    end_ns = int(now.timestamp() * 1e9)

    body = QueryRangeRequest(
        start=start_ns,
        end=end_ns,
        queries=[
            BuilderQuery(
                signal="logs",
                source="audit",
                name="A",
                limit=total_rows,
            )
        ],
    ).to_dict()

    response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
        json=body,
        timeout=60,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )

    assert response.status_code == HTTPStatus.OK
    lines = response.text.strip().split("\n")
    assert len(lines) == total_rows

    records = [json.loads(line) for line in lines]
    ids = {record["id"] for record in records}
    assert len(ids) == total_rows
    assert records[0]["body"]["message"] == "audit event 1"
    assert records[-1]["body"]["message"] == f"audit event {total_rows}"


def test_export_audit_and_logs_isolation(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_logs: Callable[[list[Logs]], None],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    """Audit exports only read signoz_audit and regular log exports only read signoz_logs."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    insert_logs(
        [
            Logs(
                timestamp=now - timedelta(seconds=10),
                body="Regular application log",
                severity_text="INFO",
                resources={"service.name": "app-service"},
                attributes={"log.kind": "regular"},
            )
        ]
    )
    insert_audit_logs(
        [
            AuditLog(
                timestamp=now - timedelta(seconds=5),
                resources={
                    "service.name": "signoz",
                    "signoz.resource.kind": "organization",
                    "signoz.resource.id": "org-001",
                },
                attributes={
                    "signoz.principal.id": "user-001",
                    "signoz.audit.verb": "update",
                    "signoz.audit.outcome": "success",
                },
                body="user-001 updated organization (org-001)",
                event_name="signoz.audit.update",
            )
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ns = int((now - timedelta(minutes=5)).timestamp() * 1e9)
    end_ns = int(now.timestamp() * 1e9)

    audit_resp = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
        json=QueryRangeRequest(
            start=start_ns,
            end=end_ns,
            queries=[BuilderQuery(signal="logs", source="audit", name="A")],
        ).to_dict(),
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    assert audit_resp.status_code == HTTPStatus.OK
    audit_records = [json.loads(line) for line in audit_resp.text.strip().split("\n")]
    assert len(audit_records) == 1
    assert audit_records[0]["body"]["message"] == "user-001 updated organization (org-001)"

    logs_resp = requests.post(
        signoz.self.host_configs["8080"].get("/api/v1/export_raw_data?format=jsonl"),
        json=QueryRangeRequest(
            start=start_ns,
            end=end_ns,
            queries=[BuilderQuery(signal="logs", name="A")],
        ).to_dict(),
        timeout=30,
        headers={
            "authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    assert logs_resp.status_code == HTTPStatus.OK
    log_records = [json.loads(line) for line in logs_resp.text.strip().split("\n")]
    assert len(log_records) == 1
    assert log_records[0]["body"] == "Regular application log"
