from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import requests

from fixtures import types
from fixtures.alerts import (
    assert_related_link_query,
    get_rule_history_top_contributors,
    labels_to_map,
    parse_related_link,
    wait_for_firing_timeline_entry,
)
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.logger import setup_logger

logger = setup_logger(__name__)

# Related links cover the window the rule queried: the rules use a 5m eval
# window, truncated to the minute, and the suite runs without evaluation delay.
RELATED_LINK_WINDOW_SECONDS = 5 * 60


def test_logs_rule_history_related_links(
    signoz: types.SigNoz,
    create_alert_rule_with_channel: Callable[[str], str],
    insert_alert_data: Callable[[list[types.AlertData], datetime], None],
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query_start_ms = int((datetime.now(tz=UTC) - timedelta(minutes=30)).timestamp() * 1000)

    insert_alert_data(
        [types.AlertData(type="logs", data_path="ruler/test_scenarios/rule_state_history_logs/alert_data.jsonl")],
        base_time=datetime.now(tz=UTC) - timedelta(minutes=5),
    )
    rule_id = create_alert_rule_with_channel("ruler/test_scenarios/rule_state_history_logs/rule.json")

    (item, query_end_ms) = wait_for_firing_timeline_entry(signoz, token, rule_id, query_start_ms)

    assert labels_to_map(item["labels"]).get("service.name") == "payment-service"
    assert item.get("relatedTracesLink", "") == ""
    assert item.get("relatedAITracesLink", "") == ""
    assert item.get("relatedLogsLink", "") != ""

    # logs explorer links carry the time range in milliseconds, anchored to the
    # minute-truncated entry timestamp
    link = parse_related_link(item["relatedLogsLink"])
    assert link["end"] == (item["unixMilli"] // 60_000) * 60_000
    assert link["end"] - link["start"] == RELATED_LINK_WINDOW_SECONDS * 1000
    assert_related_link_query(link, "logs", ["payment success", "service.name", "payment-service"])

    contributors = get_rule_history_top_contributors(signoz, token, rule_id, query_start_ms, query_end_ms)
    contributors = [c for c in contributors if labels_to_map(c["labels"]).get("service.name") == "payment-service"]
    assert len(contributors) == 1
    assert contributors[0]["count"] >= 1
    assert contributors[0].get("relatedTracesLink", "") == ""
    assert contributors[0].get("relatedAITracesLink", "") == ""
    assert contributors[0].get("relatedLogsLink", "") != ""

    # contributor counts aggregate the whole queried range, so their links span it
    contributor_link = parse_related_link(contributors[0]["relatedLogsLink"])
    assert contributor_link["start"] == query_start_ms
    assert contributor_link["end"] == query_end_ms
    assert_related_link_query(contributor_link, "logs", ["payment success", "service.name", "payment-service"])


def test_traces_rule_history_related_links(
    signoz: types.SigNoz,
    create_alert_rule_with_channel: Callable[[str], str],
    insert_alert_data: Callable[[list[types.AlertData], datetime], None],
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query_start_ms = int((datetime.now(tz=UTC) - timedelta(minutes=30)).timestamp() * 1000)

    insert_alert_data(
        [types.AlertData(type="traces", data_path="ruler/test_scenarios/rule_state_history_traces/alert_data.jsonl")],
        base_time=datetime.now(tz=UTC) - timedelta(minutes=5),
    )
    rule_id = create_alert_rule_with_channel("ruler/test_scenarios/rule_state_history_traces/rule.json")

    (item, query_end_ms) = wait_for_firing_timeline_entry(signoz, token, rule_id, query_start_ms)

    assert labels_to_map(item["labels"]).get("service.name") == "order-service"
    assert item.get("relatedLogsLink", "") == ""
    assert item.get("relatedAITracesLink", "") == ""
    assert item.get("relatedTracesLink", "") != ""

    # traces explorer links carry the time range in nanoseconds, anchored to the
    # minute-truncated entry timestamp
    link = parse_related_link(item["relatedTracesLink"])
    assert link["end"] == (item["unixMilli"] // 60_000) * 60_000_000_000
    assert link["end"] - link["start"] == RELATED_LINK_WINDOW_SECONDS * 1_000_000_000
    assert_related_link_query(link, "traces", ["http.request.path", "/order", "service.name", "order-service"])

    contributors = get_rule_history_top_contributors(signoz, token, rule_id, query_start_ms, query_end_ms)
    contributors = [c for c in contributors if labels_to_map(c["labels"]).get("service.name") == "order-service"]
    assert len(contributors) == 1
    assert contributors[0]["count"] >= 1
    assert contributors[0].get("relatedLogsLink", "") == ""
    assert contributors[0].get("relatedAITracesLink", "") == ""
    assert contributors[0].get("relatedTracesLink", "") != ""

    # contributor counts aggregate the whole queried range, so their links span it
    contributor_link = parse_related_link(contributors[0]["relatedTracesLink"])
    assert contributor_link["start"] == query_start_ms * 1_000_000
    assert contributor_link["end"] == query_end_ms * 1_000_000
    assert_related_link_query(contributor_link, "traces", ["http.request.path", "/order", "service.name", "order-service"])


def test_ai_traces_rule_history_related_links(
    signoz: types.SigNoz,
    create_alert_rule_with_channel: Callable[[str], str],
    insert_alert_data: Callable[[list[types.AlertData], datetime], None],
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query_start_ms = int((datetime.now(tz=UTC) - timedelta(minutes=30)).timestamp() * 1000)

    insert_alert_data(
        [types.AlertData(type="traces", data_path="ruler/test_scenarios/rule_state_history_ai_traces/alert_data.jsonl")],
        base_time=datetime.now(tz=UTC) - timedelta(minutes=5),
    )
    rule_id = create_alert_rule_with_channel("ruler/test_scenarios/rule_state_history_ai_traces/rule.json")

    (item, query_end_ms) = wait_for_firing_timeline_entry(signoz, token, rule_id, query_start_ms)

    assert labels_to_map(item["labels"]).get("service.name") == "llm-gateway"
    assert item.get("relatedLogsLink", "") == ""
    assert item.get("relatedTracesLink", "") == ""
    assert item.get("relatedAITracesLink", "") != ""

    # AI alert links follow the traces explorer shape: a nanosecond range
    # anchored to the minute-truncated entry timestamp
    link = parse_related_link(item["relatedAITracesLink"])
    assert link["end"] == (item["unixMilli"] // 60_000) * 60_000_000_000
    assert link["end"] - link["start"] == RELATED_LINK_WINDOW_SECONDS * 1_000_000_000
    assert_related_link_query(link, "traces", ["trace.input_tokens", "100", "service.name", "llm-gateway"])
    # the AI explorer only resolves trace.* fields for builder_ai_query
    assert link["composite_query"]["builder"]["queryData"][0]["builderQueryType"] == "builder_ai_query"

    contributors = get_rule_history_top_contributors(signoz, token, rule_id, query_start_ms, query_end_ms)
    contributors = [c for c in contributors if labels_to_map(c["labels"]).get("service.name") == "llm-gateway"]
    assert len(contributors) == 1
    assert contributors[0]["count"] >= 1
    assert contributors[0].get("relatedLogsLink", "") == ""
    assert contributors[0].get("relatedTracesLink", "") == ""
    assert contributors[0].get("relatedAITracesLink", "") != ""

    contributor_link = parse_related_link(contributors[0]["relatedAITracesLink"])
    assert contributor_link["start"] == query_start_ms * 1_000_000
    assert contributor_link["end"] == query_end_ms * 1_000_000
    assert_related_link_query(contributor_link, "traces", ["trace.input_tokens", "100", "service.name", "llm-gateway"])
    assert contributor_link["composite_query"]["builder"]["queryData"][0]["builderQueryType"] == "builder_ai_query"


def test_multi_query_logs_rule_history_related_links(
    signoz: types.SigNoz,
    create_alert_rule_with_channel: Callable[[str], str],
    insert_alert_data: Callable[[list[types.AlertData], datetime], None],
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query_start_ms = int((datetime.now(tz=UTC) - timedelta(minutes=30)).timestamp() * 1000)

    insert_alert_data(
        [types.AlertData(type="logs", data_path="ruler/test_scenarios/rule_state_history_multi_query_logs/alert_data.jsonl")],
        base_time=datetime.now(tz=UTC) - timedelta(minutes=5),
    )
    rule_id = create_alert_rule_with_channel("ruler/test_scenarios/rule_state_history_multi_query_logs/rule.json")

    (item, query_end_ms) = wait_for_firing_timeline_entry(signoz, token, rule_id, query_start_ms)

    assert labels_to_map(item["labels"]).get("service.name") == "payment-service"
    assert item.get("relatedLogsLink", "") != ""

    # the rule evaluates query A alone, so query B plays no part in the alert
    # and its filter stays out of the link
    link = parse_related_link(item["relatedLogsLink"])
    assert link["composite_query"]["builder"]["queryData"] == [{"dataSource": "logs", "filter": {"expression": "(body CONTAINS 'payment success') AND service.name='payment-service'"}}]

    contributors = get_rule_history_top_contributors(signoz, token, rule_id, query_start_ms, query_end_ms)
    contributors = [c for c in contributors if labels_to_map(c["labels"]).get("service.name") == "payment-service"]
    assert len(contributors) == 1
    assert contributors[0].get("relatedLogsLink", "") != ""

    contributor_link = parse_related_link(contributors[0]["relatedLogsLink"])
    assert contributor_link["composite_query"]["builder"]["queryData"] == [{"dataSource": "logs", "filter": {"expression": "(body CONTAINS 'payment success') AND service.name='payment-service'"}}]


def test_formula_logs_rule_history_related_links(
    signoz: types.SigNoz,
    create_alert_rule_with_channel: Callable[[str], str],
    insert_alert_data: Callable[[list[types.AlertData], datetime], None],
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query_start_ms = int((datetime.now(tz=UTC) - timedelta(minutes=30)).timestamp() * 1000)

    insert_alert_data(
        [types.AlertData(type="logs", data_path="ruler/test_scenarios/rule_state_history_formula_logs/alert_data.jsonl")],
        base_time=datetime.now(tz=UTC) - timedelta(minutes=5),
    )
    rule_id = create_alert_rule_with_channel("ruler/test_scenarios/rule_state_history_formula_logs/rule.json")

    (item, query_end_ms) = wait_for_firing_timeline_entry(signoz, token, rule_id, query_start_ms)

    assert labels_to_map(item["labels"]).get("service.name") == "payment-service"
    assert item.get("relatedLogsLink", "") != ""

    # the rule evaluates formula F1 over the hidden queries A and B, so the
    # link's one query ORs both filters, each narrowed to the firing series' labels
    link = parse_related_link(item["relatedLogsLink"])
    assert link["composite_query"]["builder"]["queryData"] == [
        {
            "dataSource": "logs",
            "filter": {"expression": "((body CONTAINS 'payment success') AND service.name='payment-service') OR ((severity_text='INFO') AND service.name='payment-service')"},
        }
    ]

    contributors = get_rule_history_top_contributors(signoz, token, rule_id, query_start_ms, query_end_ms)
    contributors = [c for c in contributors if labels_to_map(c["labels"]).get("service.name") == "payment-service"]
    assert len(contributors) == 1
    assert contributors[0].get("relatedLogsLink", "") != ""

    contributor_link = parse_related_link(contributors[0]["relatedLogsLink"])
    assert contributor_link["composite_query"]["builder"]["queryData"] == [
        {
            "dataSource": "logs",
            "filter": {"expression": "((body CONTAINS 'payment success') AND service.name='payment-service') OR ((severity_text='INFO') AND service.name='payment-service')"},
        }
    ]


def test_logs_rule_alert(
    signoz: types.SigNoz,
    create_alert_rule_with_channel: Callable[[str], str],
    insert_alert_data: Callable[[list[types.AlertData], datetime], None],
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    query_start_ms = int((datetime.now(tz=UTC) - timedelta(minutes=30)).timestamp() * 1000)

    insert_alert_data(
        [types.AlertData(type="logs", data_path="ruler/test_scenarios/rule_state_history_logs/alert_data.jsonl")],
        base_time=datetime.now(tz=UTC) - timedelta(minutes=5),
    )
    rule_id = create_alert_rule_with_channel("ruler/test_scenarios/rule_state_history_logs/rule.json")

    (item, _) = wait_for_firing_timeline_entry(signoz, token, rule_id, query_start_ms)

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"/api/v2/rules/{rule_id}/alerts/{item['fingerprint']}"),
        params={"firedAt": item["unixMilli"]},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text

    window_end = (item["unixMilli"] // 60_000) * 60_000
    assert response.json()["data"] == {
        "ruleId": rule_id,
        "ruleName": "rule_state_history_logs",
        "fingerprint": str(item["fingerprint"]),
        "labels": item["labels"],
        "state": "firing",
        "firedAt": item["unixMilli"],
        "resolvedAt": 0,
        "value": item["value"],
        "windowStart": window_end - RELATED_LINK_WINDOW_SECONDS * 1000,
        "windowEnd": window_end,
        "stateChanges": [{"state": "firing", "unixMilli": item["unixMilli"], "value": item["value"]}],
        "relatedLogsLink": item["relatedLogsLink"],
    }

    # nothing was firing just before the alert fired
    response = requests.get(
        signoz.self.host_configs["8080"].get(f"/api/v2/rules/{rule_id}/alerts/{item['fingerprint']}"),
        params={"firedAt": item["unixMilli"] - 1},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NOT_FOUND, response.text
