from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus
from typing import Any

import requests

from fixtures import types
from fixtures.audit import (
    ALICE_CREATED_DASHBOARD,
    AuditLog,
    sample_audit_logs,
)
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD

KEYS_PATH = "/api/v1/fields/keys"
VALUES_PATH = "/api/v1/fields/values"


def _get_fields(
    signoz: types.SigNoz,
    token: str,
    path: str,
    params: dict[str, Any],
) -> dict[str, Any]:
    response = requests.get(
        signoz.self.host_configs["8080"].get(path),
        params=params,
        headers={"Authorization": f"Bearer {token}"},
        timeout=10,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    return response.json()["data"]


def test_audit_fields_keys_discovery_and_filters(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    now = datetime.now(tz=UTC)
    insert_audit_logs(sample_audit_logs(now))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    data = _get_fields(signoz, token, KEYS_PATH, {"signal": "logs", "source": "audit"})
    assert data["complete"] is True
    keys = data["keys"]

    assert any(k["fieldContext"] == "attribute" and k["fieldDataType"] == "string" for k in keys["signoz.principal.email"])
    assert any(k["fieldContext"] == "attribute" and k["fieldDataType"] == "number" for k in keys["signoz.audit.fields_changed"])
    assert any(k["fieldContext"] == "resource" and k["fieldDataType"] == "string" for k in keys["signoz.resource.kind"])
    assert any(k["fieldContext"] == "resource" and k["fieldDataType"] == "string" for k in keys["service.name"])
    assert any(k["fieldContext"] == "log" for k in keys["event_name"])
    assert any(k["fieldContext"] == "log" for k in keys["body"])
    assert any(k["fieldContext"] == "scope" for k in keys["scope.name"])
    assert any(k["fieldContext"] == "scope" for k in keys["scope.version"])

    filtered = _get_fields(
        signoz,
        token,
        KEYS_PATH,
        {"signal": "logs", "source": "audit", "fieldContext": "resource", "searchText": "resource.kind"},
    )
    assert filtered["complete"] is True
    assert list(filtered["keys"].keys()) == ["signoz.resource.kind"]

    numeric = _get_fields(
        signoz,
        token,
        KEYS_PATH,
        {"signal": "logs", "source": "audit", "fieldDataType": "number"},
    )
    assert "signoz.audit.fields_changed" in numeric["keys"]
    assert "severity_number" in numeric["keys"]
    assert "signoz.principal.email" not in numeric["keys"]

    limited = _get_fields(
        signoz,
        token,
        KEYS_PATH,
        {"signal": "logs", "source": "audit", "fieldContext": "attribute", "limit": 2},
    )
    assert limited["complete"] is False
    assert len(limited["keys"]) == 2


def test_audit_fields_keys_empty_table_returns_intrinsics(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],  # pylint: disable=unused-argument
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    data = _get_fields(signoz, token, KEYS_PATH, {"signal": "logs", "source": "audit"})
    assert data["complete"] is True
    assert "event_name" in data["keys"]
    assert "body" in data["keys"]
    assert "scope.name" in data["keys"]
    assert "signoz.principal.email" not in data["keys"]


def test_audit_fields_values_across_contexts_and_types(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    now = datetime.now(tz=UTC)
    insert_audit_logs(sample_audit_logs(now))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    bare_res = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "signoz.resource.kind"})
    assert bare_res["complete"] is True
    assert set(bare_res["values"]["stringValues"]) == {"dashboard", "alert-rule", "user"}

    prefixed_res = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "resource.signoz.resource.kind"})
    assert set(prefixed_res["values"]["stringValues"]) == {"dashboard", "alert-rule", "user"}

    emails = _get_fields(
        signoz,
        token,
        VALUES_PATH,
        {
            "signal": "logs",
            "source": "audit",
            "name": "signoz.principal.email",
            "searchText": "alice",
            "existingQuery": "signoz.audit.outcome = 'failure'",
        },
    )
    assert emails["complete"] is True
    assert emails["values"]["stringValues"] == ["alice@acme.com"]
    assert not emails["values"].get("relatedValues")

    changed = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "signoz.audit.fields_changed"})
    assert changed["complete"] is True
    assert set(changed["values"]["numberValues"]) == {3, 8, 12}

    events = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "event_name"})
    assert set(events["values"]["stringValues"]) == {"signoz.audit.create", "signoz.audit.update", "signoz.audit.delete"}

    sev_nums = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "severity_number"})
    assert set(sev_nums["values"]["numberValues"]) == {9, 17}

    bodies = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "body", "searchText": "created dashboard"})
    assert bodies["values"]["stringValues"] == [ALICE_CREATED_DASHBOARD]

    scope_versions = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "scope.version"})
    assert set(scope_versions["values"]["stringValues"]) == {"1.0.0", "2.0.0"}

    limited_verbs = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "signoz.audit.verb", "limit": 2})
    assert limited_verbs["complete"] is False
    assert len(limited_verbs["values"]["stringValues"]) == 2


def test_audit_fields_values_time_bounds(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    now = datetime.now(tz=UTC)
    old_ts = now - timedelta(days=2)
    insert_audit_logs(
        [
            AuditLog(
                timestamp=old_ts,
                resources={"service.name": "signoz", "signoz.resource.kind": "legacy-resource"},
                attributes={"signoz.principal.email": "old@acme.com", "signoz.audit.verb": "create"},
                event_name="signoz.audit.create",
            ),
            AuditLog(
                timestamp=now - timedelta(minutes=5),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard"},
                attributes={"signoz.principal.email": "recent@acme.com", "signoz.audit.verb": "update"},
                event_name="signoz.audit.update",
            ),
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    unbounded = _get_fields(signoz, token, VALUES_PATH, {"signal": "logs", "source": "audit", "name": "signoz.principal.email"})
    assert set(unbounded["values"]["stringValues"]) == {"old@acme.com", "recent@acme.com"}

    # startUnixMilli rounds down to a 6-hour boundary on the backend, so a 2-day-old row stays outside.
    start_ms = int((now - timedelta(hours=1)).timestamp() * 1000)
    end_ms = int((now + timedelta(minutes=1)).timestamp() * 1000)
    bounded_attr = _get_fields(
        signoz,
        token,
        VALUES_PATH,
        {
            "signal": "logs",
            "source": "audit",
            "name": "signoz.principal.email",
            "startUnixMilli": start_ms,
            "endUnixMilli": end_ms,
        },
    )
    assert bounded_attr["values"]["stringValues"] == ["recent@acme.com"]

    bounded_res = _get_fields(
        signoz,
        token,
        VALUES_PATH,
        {
            "signal": "logs",
            "source": "audit",
            "name": "signoz.resource.kind",
            "fieldContext": "resource",
            "startUnixMilli": start_ms,
            "endUnixMilli": end_ms,
        },
    )
    assert bounded_res["values"]["stringValues"] == ["dashboard"]
