from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

from fixtures import types
from fixtures.audit import (
    ALICE_CREATED_DASHBOARD,
    AuditLog,
    sample_audit_logs,
)
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.metadata import get_field_keys, get_field_values


def test_audit_fields_keys_discovery_and_filters(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    now = datetime.now(tz=UTC)
    insert_audit_logs(sample_audit_logs(now))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = get_field_keys(signoz, token, {"signal": "logs", "source": "audit"})
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]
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

    response = get_field_keys(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "fieldContext": "resource",
            "searchText": "resource.kind",
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    filtered = response.json()["data"]
    assert filtered["complete"] is True
    assert list(filtered["keys"].keys()) == ["signoz.resource.kind"]

    response = get_field_keys(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "fieldDataType": "number"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    numeric = response.json()["data"]
    assert "signoz.audit.fields_changed" in numeric["keys"]
    assert "severity_number" in numeric["keys"]
    assert "signoz.principal.email" not in numeric["keys"]

    response = get_field_keys(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "fieldContext": "attribute",
            "limit": 2,
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    limited = response.json()["data"]
    assert limited["complete"] is False
    assert len(limited["keys"]) == 2


def test_audit_fields_keys_empty_table_returns_intrinsics(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],  # pylint: disable=unused-argument
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = get_field_keys(signoz, token, {"signal": "logs", "source": "audit"})
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()["data"]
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

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "signoz.resource.kind"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    bare_res = response.json()["data"]
    assert bare_res["complete"] is True
    assert set(bare_res["values"]["stringValues"]) == {"dashboard", "alert-rule", "user"}

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "resource.signoz.resource.kind"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    prefixed_res = response.json()["data"]
    assert set(prefixed_res["values"]["stringValues"]) == {"dashboard", "alert-rule", "user"}

    response = get_field_values(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "name": "signoz.principal.email",
            "searchText": "alice",
            "existingQuery": "signoz.audit.outcome = 'failure'",
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    emails = response.json()["data"]
    assert emails["complete"] is True
    assert emails["values"]["stringValues"] == ["alice@acme.com"]
    assert not emails["values"].get("relatedValues")

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "signoz.audit.fields_changed"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    changed = response.json()["data"]
    assert changed["complete"] is True
    assert set(changed["values"]["numberValues"]) == {3, 8, 12}

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "event_name"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    events = response.json()["data"]
    assert set(events["values"]["stringValues"]) == {
        "signoz.audit.create",
        "signoz.audit.update",
        "signoz.audit.delete",
    }

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "severity_number"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    sev_nums = response.json()["data"]
    assert set(sev_nums["values"]["numberValues"]) == {9, 17}

    response = get_field_values(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "name": "body",
            "searchText": "created dashboard",
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    bodies = response.json()["data"]
    assert bodies["values"]["stringValues"] == [ALICE_CREATED_DASHBOARD]

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "scope.version"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    scope_versions = response.json()["data"]
    assert set(scope_versions["values"]["stringValues"]) == {"1.0.0", "2.0.0"}

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "signoz.audit.verb", "limit": 2},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    limited_verbs = response.json()["data"]
    assert limited_verbs["complete"] is False
    assert len(limited_verbs["values"]["stringValues"]) == 2


def test_audit_fields_fixed_lookback_window(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    now = datetime.now(tz=UTC)
    expired_ts = now - timedelta(days=35)
    recent_ts = now - timedelta(days=25)
    insert_audit_logs(
        [
            AuditLog(
                timestamp=expired_ts,
                resources={
                    "service.name": "signoz",
                    "signoz.resource.kind": "expired-resource",
                    "signoz.resource.expired_only_key": "old",
                },
                attributes={
                    "signoz.principal.email": "expired@acme.com",
                    "signoz.audit.expired_only_key": "old",
                },
                event_name="signoz.audit.create",
            ),
            AuditLog(
                timestamp=recent_ts,
                resources={
                    "service.name": "signoz",
                    "signoz.resource.kind": "dashboard",
                    "signoz.resource.recent_only_key": "recent",
                },
                attributes={"signoz.principal.email": "recent@acme.com", "signoz.audit.verb": "update"},
                event_name="signoz.audit.update",
            ),
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    wide_start_ms = int((now - timedelta(days=40)).timestamp() * 1000)
    narrow_start_ms = int((now - timedelta(hours=1)).timestamp() * 1000)
    end_ms = int((now + timedelta(minutes=1)).timestamp() * 1000)

    response = get_field_keys(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "startUnixMilli": wide_start_ms,
            "endUnixMilli": end_ms,
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    wide_keys = response.json()["data"]["keys"]
    assert "signoz.audit.verb" in wide_keys
    assert "signoz.resource.recent_only_key" in wide_keys
    assert "signoz.audit.expired_only_key" not in wide_keys
    assert "signoz.resource.expired_only_key" not in wide_keys

    response = get_field_keys(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "startUnixMilli": narrow_start_ms,
            "endUnixMilli": end_ms,
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    narrow_keys = response.json()["data"]["keys"]
    assert "signoz.audit.verb" in narrow_keys
    assert "signoz.resource.recent_only_key" in narrow_keys
    assert "signoz.audit.expired_only_key" not in narrow_keys
    assert "signoz.resource.expired_only_key" not in narrow_keys

    response = get_field_values(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "name": "signoz.principal.email",
            "startUnixMilli": narrow_start_ms,
            "endUnixMilli": end_ms,
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["values"]["stringValues"] == ["recent@acme.com"]

    response = get_field_values(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "name": "signoz.resource.kind",
            "fieldContext": "resource",
            "startUnixMilli": narrow_start_ms,
            "endUnixMilli": end_ms,
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["values"]["stringValues"] == ["dashboard"]


def test_audit_fields_skip_complex_json_types(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    now = datetime.now(tz=UTC)
    insert_audit_logs(
        [
            AuditLog(
                timestamp=now - timedelta(seconds=2),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard"},
                attributes={
                    "signoz.audit.tags": ["admin", "billing"],
                    "signoz.audit.nested": {"env": "prod"},
                    "signoz.audit.mixed": ["x", "y"],
                },
                event_name="signoz.audit.create",
            ),
            AuditLog(
                timestamp=now - timedelta(seconds=1),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard"},
                attributes={
                    "signoz.audit.mixed": "scalar-value",
                },
                event_name="signoz.audit.update",
            ),
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = get_field_keys(signoz, token, {"signal": "logs", "source": "audit"})
    assert response.status_code == HTTPStatus.OK, response.text
    keys = response.json()["data"]["keys"]
    assert "signoz.audit.tags" not in keys
    assert "signoz.audit.nested" not in keys
    assert any(k["fieldContext"] == "attribute" and k["fieldDataType"] == "string" for k in keys["signoz.audit.nested.env"])
    assert any(k["fieldContext"] == "attribute" and k["fieldDataType"] == "string" for k in keys["signoz.audit.mixed"])

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "signoz.audit.tags"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    tags_values = response.json()["data"]["values"]
    assert not tags_values.get("stringValues")
    assert not tags_values.get("numberValues")
    assert not tags_values.get("boolValues")

    response = get_field_values(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "name": "signoz.audit.tags",
            "fieldContext": "attribute",
            "fieldDataType": "string",
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert not response.json()["data"]["values"].get("stringValues")

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "signoz.audit.nested"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    nested_values = response.json()["data"]["values"]
    assert not nested_values.get("stringValues")
    assert not nested_values.get("numberValues")
    assert not nested_values.get("boolValues")

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "signoz.audit.nested.env"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["values"]["stringValues"] == ["prod"]

    response = get_field_values(
        signoz,
        token,
        {"signal": "logs", "source": "audit", "name": "signoz.audit.mixed"},
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["values"]["stringValues"] == ["scalar-value"]

    response = get_field_values(
        signoz,
        token,
        {
            "signal": "logs",
            "source": "audit",
            "name": "signoz.audit.mixed",
            "fieldContext": "attribute",
            "fieldDataType": "string",
        },
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["values"]["stringValues"] == ["scalar-value"]
