import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from http import HTTPStatus

import requests

from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.types import Operation, SigNoz

BASE_URL = "/api/v2/rules"

CHANNELS_URL = "/api/v2/notification_channels"

CHANNEL_NAME = f"concurrent-updates-{uuid.uuid4()}"

RULE_COUNT = 20

UPDATE_ROUNDS = 5

WORKERS = 16

RULE = {
    "alert": "concurrent update",
    "description": "rule updated in parallel",
    "alertType": "METRIC_BASED_ALERT",
    "ruleType": "threshold_rule",
    "condition": {
        "thresholds": {
            "kind": "basic",
            "spec": [{"name": "critical", "target": 90, "matchType": "at_least_once", "op": "above", "channels": [CHANNEL_NAME]}],
        },
        "compositeQuery": {
            "queryType": "builder",
            "panelType": "graph",
            "queries": [
                {
                    "type": "builder_query",
                    "spec": {
                        "name": "A",
                        "signal": "metrics",
                        "aggregations": [{"metricName": "concurrent_rule_updates_cpu", "timeAggregation": "avg", "spaceAggregation": "max"}],
                    },
                }
            ],
        },
        "selectedQueryName": "A",
    },
    "labels": {"severity": "critical"},
    "annotations": {"summary": "s", "description": "d"},
    "disabled": False,
    "evaluation": {"kind": "rolling", "spec": {"evalWindow": "5m0s", "frequency": "1m"}},
    "notificationSettings": {
        "groupBy": [],
        "usePolicy": False,
        "renotify": {"enabled": False, "interval": "30m", "alertStates": []},
    },
    "schemaVersion": "v2alpha1",
}


def test_concurrent_rule_updates(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(CHANNELS_URL),
        json={"name": CHANNEL_NAME, "config": {"kind": "email", "spec": {"to": "concurrent-rule-updates@integration.test", "html": "<p>body</p>"}}},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    channel_id = response.json()["data"]["id"]

    rule_ids = []
    for index in range(RULE_COUNT):
        response = requests.post(
            signoz.self.host_configs["8080"].get(BASE_URL),
            json={**RULE, "alert": f"concurrent update {index}"},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.CREATED, response.text
        rule_ids.append(response.json()["data"]["id"])

    # every update reads the rule from the rule manager while other updates write to it
    updates = []
    reads = []
    with ThreadPoolExecutor(max_workers=WORKERS) as executor:
        for update_round in range(UPDATE_ROUNDS):
            for index, rule_id in enumerate(rule_ids):
                updates.append(
                    executor.submit(
                        requests.put,
                        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
                        json={**RULE, "alert": f"concurrent update {index}", "description": f"round {update_round}"},
                        headers={"Authorization": f"Bearer {token}"},
                        timeout=30,
                    )
                )
                reads.append(
                    executor.submit(
                        requests.get,
                        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
                        headers={"Authorization": f"Bearer {token}"},
                        timeout=30,
                    )
                )

    for update in updates:
        response = update.result()
        assert response.status_code == HTTPStatus.NO_CONTENT, f"expected update to return 204, got {response.status_code}: {response.text}"

    for read in reads:
        response = read.result()
        assert response.status_code == HTTPStatus.OK, f"expected get rule to return 200, got {response.status_code}: {response.text}"

    for index, rule_id in enumerate(rule_ids):
        response = requests.get(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        rule = response.json()["data"]
        assert rule["alert"] == f"concurrent update {index}", f"expected alert name 'concurrent update {index}', got {rule['alert']}"
        assert rule["description"].startswith("round "), f"expected description from an update round, got {rule['description']}"
        assert rule["state"] != "disabled", f"expected rule {rule_id} to stay loaded after parallel updates, got state {rule['state']}"

    for rule_id in rule_ids:
        response = requests.delete(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{rule_id}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{CHANNELS_URL}/{channel_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
