from http import HTTPStatus

import requests

from fixtures import types

DERIVED_METRICS_URL = "/api/v2/derived_metrics"
MAX_LIST_LIMIT = 200


def create_derived_metric(signoz: types.SigNoz, token: str, body: dict) -> requests.Response:
    return requests.post(
        signoz.self.host_configs["8080"].get(DERIVED_METRICS_URL),
        headers={"Authorization": f"Bearer {token}"},
        json=body,
        timeout=30,
    )


def list_derived_metrics(signoz: types.SigNoz, token: str) -> list[dict]:
    definitions: list[dict] = []
    while True:
        response = requests.get(
            signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}?offset={len(definitions)}&limit={MAX_LIST_LIMIT}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        page = response.json()["data"]["definitions"]
        definitions.extend(page)
        if len(page) < MAX_LIST_LIMIT:
            return definitions


def delete_all_derived_metrics(signoz: types.SigNoz, token: str) -> None:
    for definition in list_derived_metrics(signoz, token):
        response = requests.delete(
            signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{definition['id']}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.NO_CONTENT, response.text
