from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from fixtures import types
from fixtures.audit import AuditLog
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.querier import (
    RequestType,
    assert_distribution_sums_heatmap,
    build_group_by_field,
    build_heatmap_query,
    build_linear_bucket_options,
    get_all_series,
    get_buckets,
    index_series_by_label,
    make_query_request,
)


def test_audit_heatmap(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    changed_by_action = {"update": [3, 8], "delete": [25]}
    insert_audit_logs(
        [
            AuditLog(
                timestamp=now - timedelta(seconds=index + 1),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard"},
                attributes={"signoz.audit.verb": action, "signoz.audit.fields_changed": fields_changed},
                event_name=f"signoz.audit.{action}",
            )
            for action, values in changed_by_action.items()
            for index, fields_changed in enumerate(values)
        ]
        # an event without the field is not counted
        + [
            AuditLog(
                timestamp=now - timedelta(seconds=5),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard"},
                attributes={"signoz.audit.verb": "update"},
                event_name="signoz.audit.update",
            )
        ]
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms = int((now - timedelta(minutes=5)).timestamp() * 1000)
    end_ms = int((now + timedelta(seconds=5)).timestamp() * 1000)
    queries = [
        build_heatmap_query(
            "A",
            "logs",
            "signoz.audit.fields_changed",
            source="audit",
            group_by=[build_group_by_field("signoz.audit.verb", "string", "attribute")],
            filter_expression="signoz.resource.kind = 'dashboard'",
            bucket_options=build_linear_bucket_options(20, 4),
        )
    ]
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.HEATMAP)
    assert response.status_code == HTTPStatus.OK, response.text
    assert_distribution_sums_heatmap(signoz, token, start_ms, end_ms, queries, response)

    data = response.json()
    # 20 split into 4 gives (0, 5], (5, 10], (10, 15], (15, 20]; the axis stops
    # at the highest bucket reached, and 25 is past 20 so it counts in the
    # trailing overflow
    buckets = get_buckets(data, "A")
    assert buckets == pytest.approx([0.0, 5.0, 10.0])

    series_by_action = index_series_by_label(get_all_series(data, "A"), "signoz.audit.verb")
    totals_by_action = {action: [sum(column["values"][slot] for column in series["values"]) for slot in range(len(buckets) + 1)] for action, series in series_by_action.items()}
    assert totals_by_action == {
        "update": [0, 1, 1, 0],
        "delete": [0, 0, 0, 1],
    }


def test_audit_heatmap_limit_keeps_whole_window_group_order(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_audit_logs: Callable[[list[AuditLog]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    # update: one event in each of three minutes, 3 in all. delete: two events in one minute.
    # update has the larger total, delete the larger average per minute.
    insert_audit_logs(
        [
            AuditLog(
                timestamp=now - timedelta(minutes=minute, seconds=second),
                resources={"service.name": "signoz", "signoz.resource.kind": "dashboard"},
                attributes={"signoz.audit.verb": verb, "signoz.audit.fields_changed": 3},
                event_name=f"signoz.audit.{verb}",
            )
            for verb, minute, second in [("update", 1, 10), ("update", 2, 10), ("update", 3, 10), ("delete", 1, 20), ("delete", 1, 30)]
        ]
    )

    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        int((now - timedelta(minutes=5)).timestamp() * 1000),
        int((now + timedelta(seconds=5)).timestamp() * 1000),
        [
            build_heatmap_query(
                "A",
                "logs",
                "signoz.audit.fields_changed",
                source="audit",
                group_by=[build_group_by_field("signoz.audit.verb", "string", "attribute")],
                limit=2,
                filter_expression="signoz.resource.kind = 'dashboard'",
                bucket_options=build_linear_bucket_options(20, 4),
            )
        ],
        request_type=RequestType.HEATMAP,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert [series["labels"][0]["value"] for series in get_all_series(response.json(), "A")] == ["update", "delete"]
