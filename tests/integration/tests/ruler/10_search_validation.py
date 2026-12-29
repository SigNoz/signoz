import json
from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests
from sqlalchemy import sql

from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.types import Operation, SigNoz

BASE_URL = "/api/v2/rules"

SEARCH_REJECTED = {
    "status": "error",
    "error": {
        "type": "invalid-input",
        "code": "invalid_input",
        "message": "alert rule is not valid",
        "errors": [
            {
                "message": "condition.compositeQuery.queries: query \"A\" uses search(), which alert rules do not support; filter on a specific field instead, e.g. body CONTAINS 'error'",
                "suggestions": [],
            }
        ],
        "suggestions": [],
    },
}

LOGS_RULE = {
    "alert": "search validation probe",
    "alertType": "LOGS_BASED_ALERT",
    "ruleType": "threshold_rule",
    "condition": {
        "thresholds": {
            "kind": "basic",
            "spec": [{"name": "critical", "target": 10, "matchType": "at_least_once", "op": "above", "channels": []}],
        },
        "compositeQuery": {
            "queryType": "builder",
            "panelType": "graph",
            "queries": [
                {
                    "type": "builder_query",
                    "spec": {
                        "name": "A",
                        "signal": "logs",
                        "filter": {"expression": "body CONTAINS 'payment failure'"},
                        "aggregations": [{"expression": "count()"}],
                    },
                }
            ],
        },
        "selectedQueryName": "A",
    },
    "labels": {"severity": "critical"},
    "annotations": {"summary": "s", "description": "d"},
    "disabled": True,
    "evaluation": {"kind": "rolling", "spec": {"evalWindow": "5m", "frequency": "1m"}},
    "notificationSettings": {"usePolicy": True, "renotify": {"enabled": False}},
    "schemaVersion": "v2alpha1",
}


@pytest.mark.parametrize(
    "expression",
    [
        "search('timeout')",
        "search('timeout', body, attribute)",
        "service.name = 'api' AND (severity_text = 'ERROR' OR SEARCH ('panic'))",
    ],
    ids=["unscoped", "scoped", "nested_upper_case"],
)
def test_create_rejects_search(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    expression: str,
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    query = LOGS_RULE["condition"]["compositeQuery"]["queries"][0]
    rule = {**LOGS_RULE, "condition": {**LOGS_RULE["condition"], "compositeQuery": {**LOGS_RULE["condition"]["compositeQuery"], "queries": [{**query, "spec": {**query["spec"], "filter": {"expression": expression}}}]}}}
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == SEARCH_REJECTED


def test_create_accepts_quoted_search_text(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_alert_rule: Callable[[dict], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    query = LOGS_RULE["condition"]["compositeQuery"]["queries"][0]
    rule = {**LOGS_RULE, "condition": {**LOGS_RULE["condition"], "compositeQuery": {**LOGS_RULE["condition"]["compositeQuery"], "queries": [{**query, "spec": {**query["spec"], "filter": {"expression": "body CONTAINS 'search('"}}}]}}}
    rule_id = create_alert_rule(rule)

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["condition"]["compositeQuery"]["queries"][0]["spec"]["filter"]["expression"] == "body CONTAINS 'search('"


def test_update_rejects_search(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_alert_rule: Callable[[dict], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    rule_id = create_alert_rule(LOGS_RULE)

    query = LOGS_RULE["condition"]["compositeQuery"]["queries"][0]
    rule = {**LOGS_RULE, "condition": {**LOGS_RULE["condition"], "compositeQuery": {**LOGS_RULE["condition"]["compositeQuery"], "queries": [{**query, "spec": {**query["spec"], "filter": {"expression": "search('timeout')"}}}]}}}
    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == SEARCH_REJECTED


def test_patch_rejects_condition_with_search(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_alert_rule: Callable[[dict], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    rule_id = create_alert_rule(LOGS_RULE)

    query = LOGS_RULE["condition"]["compositeQuery"]["queries"][0]
    condition = {**LOGS_RULE["condition"], "compositeQuery": {**LOGS_RULE["condition"]["compositeQuery"], "queries": [{**query, "spec": {**query["spec"], "filter": {"expression": "search('timeout')"}}}]}}
    response = requests.patch(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        json={"condition": condition},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == SEARCH_REJECTED


def test_test_rule_rejects_search(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    query = LOGS_RULE["condition"]["compositeQuery"]["queries"][0]
    rule = {**LOGS_RULE, "condition": {**LOGS_RULE["condition"], "compositeQuery": {**LOGS_RULE["condition"]["compositeQuery"], "queries": [{**query, "spec": {**query["spec"], "filter": {"expression": "search('timeout')"}}}]}}}
    response = requests.post(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/test"),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=10,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == SEARCH_REJECTED


def test_stored_search_rule_can_be_disabled_not_enabled(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    create_alert_rule: Callable[[dict], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    rule_id = create_alert_rule({**LOGS_RULE, "disabled": False})

    with signoz.sqlstore.conn.connect() as conn:
        stored = json.loads(conn.execute(sql.text("SELECT data FROM rule WHERE id = :id"), {"id": rule_id}).scalar_one())
        stored["condition"]["compositeQuery"]["queries"][0]["spec"]["filter"] = {"expression": "search('timeout')"}
        result = conn.execute(sql.text("UPDATE rule SET data = :data WHERE id = :id"), {"data": json.dumps(stored), "id": rule_id})
        assert result.rowcount == 1
        conn.commit()

    response = requests.patch(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        json={"disabled": True, "alert": "search validation probe renamed", "condition": stored["condition"]},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text

    response = requests.patch(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        json={"disabled": False},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == SEARCH_REJECTED

    response = requests.patch(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        data='{"disabled": false, "disabled": null}',
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == SEARCH_REJECTED

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["disabled"] is True
    assert response.json()["data"]["alert"] == "search validation probe renamed"
    assert response.json()["data"]["condition"]["compositeQuery"]["queries"][0]["spec"]["filter"]["expression"] == "search('timeout')"

    response = requests.post(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}/clone"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == SEARCH_REJECTED


def test_stored_search_rule_can_be_deleted(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=LOGS_RULE,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    rule_id = response.json()["data"]["id"]

    with signoz.sqlstore.conn.connect() as conn:
        stored = json.loads(conn.execute(sql.text("SELECT data FROM rule WHERE id = :id"), {"id": rule_id}).scalar_one())
        stored["condition"]["compositeQuery"]["queries"][0]["spec"]["filter"] = {"expression": "search('timeout')"}
        result = conn.execute(sql.text("UPDATE rule SET data = :data WHERE id = :id"), {"data": json.dumps(stored), "id": rule_id})
        assert result.rowcount == 1
        conn.commit()

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NOT_FOUND, response.text
