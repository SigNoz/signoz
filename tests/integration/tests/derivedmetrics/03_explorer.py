import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import requests
from wiremock.resources.mappings import Mapping

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, add_license
from fixtures.derivedmetrics import DERIVED_METRICS_URL, create_derived_metric
from fixtures.metrics import Metrics


def test_setup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)


def test_explorer_carries_definition_of_derived_metric(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    insert_metrics: Callable[[list[Metrics]], None],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}
    derived_name = f"signoz.derived.it.explorer_{uuid.uuid4().hex[:8]}"
    sent_name = "explorer.sent.requests"

    # The definition comes first: create refuses a name that already has data.
    response = create_derived_metric(signoz, token, {"name": derived_name, "signal": "logs", "filter": "", "aggregation": {"kind": "count", "spec": {}}, "labels": {"attributes": [], "resource": []}})
    assert response.status_code == HTTPStatus.CREATED, response.text
    definition_id = response.json()["data"]["id"]
    now = datetime.now(tz=UTC).replace(microsecond=0)
    insert_metrics([Metrics(metric_name=name, labels={"service.name": "checkout"}, timestamp=now - timedelta(minutes=1), value=1.0) for name in (derived_name, sent_name)])

    response = requests.post(
        signoz.self.host_configs["8080"].get("/api/v2/metrics/stats"),
        json={"start": int((now - timedelta(minutes=10)).timestamp() * 1000), "end": int(now.timestamp() * 1000), "limit": 50},
        headers=headers,
        timeout=10,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert {stat["metricName"]: stat["definition"] and stat["definition"]["id"] for stat in response.json()["data"]["metrics"]} == {derived_name: definition_id, sent_name: None}

    metadata = {name: requests.get(signoz.self.host_configs["8080"].get(f"/api/v2/metrics/metadata?metricName={name}"), headers=headers, timeout=10) for name in (derived_name, sent_name)}
    assert [response.status_code for response in metadata.values()] == [HTTPStatus.OK, HTTPStatus.OK]
    assert {name: response.json()["data"]["definition"] and response.json()["data"]["definition"]["id"] for name, response in metadata.items()} == {derived_name: definition_id, sent_name: None}

    # A deleted definition still marks its metric, whose data stays.
    response = requests.delete(signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{definition_id}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    response = requests.get(signoz.self.host_configs["8080"].get(f"/api/v2/metrics/metadata?metricName={derived_name}"), headers=headers, timeout=10)
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["definition"]["id"] == definition_id
    assert response.json()["data"]["definition"]["deletedAt"] is not None
