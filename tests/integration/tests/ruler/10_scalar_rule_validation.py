import copy
from collections.abc import Callable
from http import HTTPStatus

import requests

from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.types import Operation, SigNoz

BASE_URL = "/api/v2/rules"

TABLE_RULE = {
    "alert": "table probe",
    "alertType": "LOGS_BASED_ALERT",
    "ruleType": "threshold_rule",
    "condition": {
        "thresholds": {
            "kind": "table",
            "spec": [{"name": "critical", "target": 100, "op": "above", "rows": "any", "channels": []}],
        },
        "compositeQuery": {
            "queryType": "builder",
            "panelType": "table",
            "queries": [
                {
                    "type": "builder_query",
                    "spec": {
                        "name": "A",
                        "signal": "logs",
                        "filter": {"expression": "severity_text = 'ERROR'"},
                        "groupBy": [{"name": "service.name", "fieldContext": "resource", "fieldDataType": "string"}],
                        "aggregations": [{"expression": "count()", "alias": "errors"}],
                    },
                }
            ],
        },
        "selectedColumnName": "errors",
    },
    "labels": {},
    "annotations": {"summary": "s", "description": "d"},
    "disabled": True,
    "evaluation": {"kind": "rolling", "spec": {"evalWindow": "5m", "frequency": "1m"}},
    "notificationSettings": {"usePolicy": False, "renotify": {"enabled": False}},
    "schemaVersion": "v2alpha1",
}

VALUE_RULE = {
    "alert": "value probe",
    "alertType": "METRIC_BASED_ALERT",
    "ruleType": "threshold_rule",
    "condition": {
        "thresholds": {
            "kind": "value",
            "spec": [{"name": "critical", "target": 0.9, "op": "above", "channels": []}],
        },
        "compositeQuery": {
            "queryType": "builder",
            "panelType": "value",
            "queries": [
                {
                    "type": "builder_query",
                    "spec": {
                        "name": "A",
                        "signal": "metrics",
                        "filter": {"expression": "host.name = 'db-1'"},
                        "aggregations": [{"metricName": "scalar_probe_cpu", "timeAggregation": "avg", "spaceAggregation": "avg", "reduceTo": "avg"}],
                    },
                }
            ],
        },
    },
    "labels": {},
    "annotations": {"summary": "s", "description": "d"},
    "disabled": True,
    "evaluation": {"kind": "rolling", "spec": {"evalWindow": "5m", "frequency": "1m"}},
    "notificationSettings": {"usePolicy": False, "renotify": {"enabled": False}},
    "schemaVersion": "v2alpha1",
}


def test_create_rejects_basic_kind_on_table_panel(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(TABLE_RULE)
    rule["condition"]["thresholds"] = {
        "kind": "basic",
        "spec": [{"name": "critical", "target": 100, "matchType": "at_least_once", "op": "above", "channels": []}],
    }
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.thresholds.kind: "basic" does not match panelType "table"; must be "table"', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_value_kind_on_graph_panel(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(VALUE_RULE)
    rule["condition"]["compositeQuery"]["panelType"] = "graph"
    rule["condition"]["selectedQueryName"] = "A"
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.thresholds.kind: "value" does not match panelType "graph"; must be "basic"', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_selected_query_name_on_table_panel(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(TABLE_RULE)
    rule["condition"]["selectedQueryName"] = "A"
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.selectedQueryName: graph only; refused on panelType "table"', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_omitted_selected_column_name(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(TABLE_RULE)
    del rule["condition"]["selectedColumnName"]
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.selectedColumnName: field is required on panelType "table"', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_unknown_selected_column_name(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(TABLE_RULE)
    rule["condition"]["selectedColumnName"] = "latency"
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.selectedColumnName: "latency" does not match any column of the result', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_ambiguous_selected_column_name(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    # two unaliased counts are both reported as __result_0
    rule = copy.deepcopy(TABLE_RULE)
    rule["condition"]["compositeQuery"]["queries"] = [
        {"type": "builder_query", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]}},
        {"type": "builder_query", "spec": {"name": "B", "signal": "logs", "aggregations": [{"expression": "count()"}]}},
    ]
    rule["condition"]["selectedColumnName"] = "__result_0"
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.selectedColumnName: "__result_0" names 2 columns of the result; alias the aggregations to tell them apart', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_require_min_points_on_table_panel(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(TABLE_RULE)
    rule["condition"]["requireMinPoints"] = True
    rule["condition"]["requiredNumPoints"] = 2
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": "condition.requireMinPoints: graph only; a row is one point", "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_unknown_rows(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(TABLE_RULE)
    rule["condition"]["thresholds"]["spec"][0]["rows"] = "some"
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.thresholds.spec.rows: unsupported value "some"; must be one of any, all', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_match_type_on_table_threshold(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(TABLE_RULE)
    rule["condition"]["thresholds"]["spec"][0]["matchType"] = "at_least_once"
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": 'failed to parse json: failed to unmarshal rule threshold spec: json: unknown field "matchType"',
            "errors": [],
            "suggestions": [],
        },
    }


def test_create_rejects_selected_column_name_on_value_panel(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(VALUE_RULE)
    rule["condition"]["selectedColumnName"] = "__result_0"
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.selectedColumnName: table only; refused on panelType "value"', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_group_by_on_value_panel(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(VALUE_RULE)
    rule["condition"]["compositeQuery"]["queries"][0]["spec"]["groupBy"] = [{"name": "host.name", "fieldContext": "resource", "fieldDataType": "string"}]
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [{"message": 'condition.compositeQuery.queries: the result is grouped by host.name; panelType "value" takes one cell', "suggestions": []}],
            "suggestions": [],
        },
    }


def test_create_rejects_two_queries_on_value_panel(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    rule = copy.deepcopy(VALUE_RULE)
    second_query = copy.deepcopy(rule["condition"]["compositeQuery"]["queries"][0])
    second_query["spec"]["name"] = "B"
    rule["condition"]["compositeQuery"]["queries"].append(second_query)
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=rule,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json() == {
        "status": "error",
        "error": {
            "type": "invalid-input",
            "code": "invalid_input",
            "message": "alert rule is not valid",
            "errors": [
                {"message": 'condition.compositeQuery.queries: panelType "value" takes one enabled query, got 2', "suggestions": []},
                {"message": 'condition.compositeQuery.queries: the result has 2 aggregation columns; panelType "value" takes one cell', "suggestions": []},
            ],
            "suggestions": [],
        },
    }
