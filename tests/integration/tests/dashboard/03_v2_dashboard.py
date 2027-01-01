import uuid
from collections.abc import Callable
from http import HTTPStatus

import pytest
import requests

from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.dashboards import delete_all_dashboards
from fixtures.metrics import Metrics
from fixtures.types import Operation, SigNoz

BASE_URL = "/api/v2/dashboards"


# ─── failure cases (create no dashboards) ────────────────────────────────────


def test_create_rejects_wrong_schema_version(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    body = response.json()
    assert body["status"] == "error"
    assert body["error"]["code"] == "dashboard_invalid_input"
    assert body["error"]["message"] == 'schemaVersion must be "v6", got ""'


def test_create_rejects_missing_name(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={"schemaVersion": "v6"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    body = response.json()
    assert body["error"]["code"] == "dashboard_invalid_input"
    assert body["error"]["message"] == "name is required"


def test_create_rejects_non_dns_name(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "Not A Label",
            "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Not A Label"}},
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"


def test_create_rejects_unknown_field(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "rejects-unknown",
            "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Rejects Unknown"}, "links": []},
            "tags": [],
            "unknownfield": "boom",
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"
    assert "unknown field" in response.json()["error"]["message"]


def test_create_rejects_reserved_tag_key(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "rejects-reserved",
            "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Rejects Reserved"}},
            "tags": [{"key": "source", "value": "x"}],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"


def test_create_rejects_too_many_tags(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    tags = [{"key": f"k{i}", "value": "v"} for i in range(11)]
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "too-many-tags",
            "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Too Many"}},
            "tags": tags,
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"


def test_create_rejects_long_display_name(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    # Display names are bounded at 128 characters; one over must be rejected.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "long-display-name",
            "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "x" * 129}},
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"
    assert "spec.display.name: dashboard name must be at most 128 characters" in response.json()["error"]["message"]

    # A grid layout title has its own, larger bound of 256 characters; one over
    # must be rejected.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "long-layout-title",
            "spec": {
                "variables": [],
                "panels": {},
                "display": {"name": "Long Layout Title"},
                "links": [],
                "layouts": [{"kind": "Grid", "spec": {"display": {"title": "x" * 257}, "items": []}}],
            },
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"
    assert "spec.layouts[0].spec.display.title: layout name must be at most 256 characters" in response.json()["error"]["message"]


def test_create_rejects_all_value_without_multiselect(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    # A list variable cannot offer an "all" value unless it also allows selecting
    # multiple values — allowAllValue without allowMultiple must be rejected.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "all-without-multi",
            "spec": {
                "panels": {},
                "layouts": [],
                "display": {"name": "All Without Multi"},
                "links": [],
                "variables": [
                    {
                        "kind": "ListVariable",
                        "spec": {
                            "name": "svc",
                            "allowAllValue": True,
                            "allowMultiple": False,
                            "plugin": {
                                "kind": "signoz/DynamicVariable",
                                "spec": {"name": "service.name", "signal": "metrics"},
                            },
                        },
                    }
                ],
            },
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"
    assert "allowAllValue cannot be set" in response.json()["error"]["message"]


def test_create_rejects_invalid_grid_layout(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    def panel(name: str) -> dict:
        return {
            "kind": "Panel",
            "spec": {
                "display": {"name": name},
                "links": [],
                "plugin": {"kind": "signoz/TablePanel", "spec": {}},
                "queries": [
                    {
                        "kind": "time_series",
                        "spec": {
                            "plugin": {
                                "kind": "signoz/BuilderQuery",
                                "spec": {
                                    "name": "A",
                                    "signal": "logs",
                                    "aggregations": [{"expression": "count()"}],
                                },
                            }
                        },
                    }
                ],
            },
        }

    # Two grid items reference valid, distinct panels but share cells, so the
    # overlap is the only violation.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "rejects-overlap",
            "spec": {
                "variables": [],
                "display": {"name": "Rejects Overlap"},
                "panels": {"p1": panel("P1"), "p2": panel("P2")},
                "layouts": [
                    {
                        "kind": "Grid",
                        "spec": {
                            "items": [
                                {"x": 0, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p1"}},
                                {"x": 3, "y": 3, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p2"}},
                            ]
                        },
                    }
                ],
                "links": [],
            },
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"
    assert "overlap" in response.json()["error"]["message"]

    # One panel placed by two grid items (side by side, so they clear the overlap
    # check first). The frontend keys grid items by panel id, so this is rejected.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "rejects-multiref",
            "spec": {
                "variables": [],
                "display": {"name": "Rejects Multiref"},
                "panels": {"p1": panel("P1")},
                "layouts": [
                    {
                        "kind": "Grid",
                        "spec": {
                            "items": [
                                {"x": 0, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p1"}},
                                {"x": 6, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p1"}},
                            ]
                        },
                    }
                ],
                "links": [],
            },
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"
    assert "already placed" in response.json()["error"]["message"]

    # More grid items than allowed. The item-count check runs before the
    # panel-ref check, so content-less items suffice here.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "rejects-too-many-items",
            "spec": {
                "variables": [],
                "panels": {},
                "display": {"name": "Rejects Too Many"},
                "layouts": [
                    {
                        "kind": "Grid",
                        "spec": {"items": [{"x": 0, "y": 0, "width": 1, "height": 1} for _ in range(101)]},
                    }
                ],
                "links": [],
            },
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_invalid_input"
    assert "maximum" in response.json()["error"]["message"]


@pytest.mark.parametrize(
    "params",
    [
        {"sort": "bogus"},
        {"order": "bogus"},
        {"limit": -1},
        {"offset": -1},
    ],
)
def test_list_rejects_invalid_params(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    params: dict,
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
        params=params,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert response.json()["error"]["code"] == "dashboard_list_invalid"


def test_get_rejects_malformed_id(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/not-a-uuid"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST


def test_get_missing_dashboard_returns_not_found(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{uuid.uuid4()}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.NOT_FOUND


def test_update_rejects_malformed_id(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/not-a-uuid"),
        json={
            "schemaVersion": "v6",
            "name": "malformed-id",
            "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Malformed Id"}},
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST


def test_update_missing_dashboard_returns_not_found(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{uuid.uuid4()}"),
        json={
            "schemaVersion": "v6",
            "name": "missing-dashboard",
            "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Missing Dashboard"}, "links": []},
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.NOT_FOUND


def test_delete_rejects_malformed_id(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/not-a-uuid"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST


def test_delete_missing_dashboard_returns_not_found(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{uuid.uuid4()}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.NOT_FOUND


def test_pin_missing_dashboard_returns_not_found(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.put(
        signoz.self.host_configs["8080"].get(f"/api/v2/users/me/dashboards/{uuid.uuid4()}/pins"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.NOT_FOUND


def test_create_migrates_legacy_v1_dashboard(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    widget_id = str(uuid.uuid4())
    v1_dashboard = {
        "title": "Legacy Import",
        "description": "posted as-is by the import flow",
        "version": "v5",
        "layout": [{"h": 6, "i": widget_id, "moved": False, "static": False, "w": 6, "x": 0, "y": 0}],
        "uploadedGrafana": False,
        "widgets": [
            {
                "description": "",
                "id": widget_id,
                "panelTypes": "graph",
                "title": "Request rate",
                "query": {
                    "builder": {
                        "queryData": [
                            {
                                "dataSource": "metrics",
                                "disabled": False,
                                "expression": "A",
                                "queryName": "A",
                                "stepInterval": 60,
                                "aggregations": [
                                    {
                                        "metricName": "signoz_calls_total",
                                        "temporality": None,
                                        "timeAggregation": "rate",
                                        "spaceAggregation": "sum",
                                        "reduceTo": "avg",
                                    }
                                ],
                                "filter": {"expression": ""},
                            }
                        ],
                        "queryFormulas": [],
                    },
                    "clickhouse_sql": [{"disabled": False, "legend": "", "name": "A", "query": ""}],
                    "promql": [{"disabled": False, "legend": "", "name": "A", "query": ""}],
                    "queryType": "builder",
                },
            }
        ],
    }

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=v1_dashboard,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text

    dashboard = response.json()["data"]
    assert dashboard["spec"]["display"]["name"] == "Legacy Import"
    assert len(dashboard["spec"]["panels"]) == 1, dashboard["spec"]["panels"]

    delete_response = requests.delete(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard['id']}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert delete_response.status_code == HTTPStatus.NO_CONTENT, delete_response.text


# ─── lifecycle ───────────────────────────────────────────────────────────────
# A single end-to-end flow through create → get → list/filter/sort → pin →
# update → lock → delete.


def test_dashboard_v2_lifecycle(  # pylint: disable=too-many-locals,too-many-statements
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    # The dashboard test files share this package's DB and it's reused across
    # runs, so start from a clean slate: delete every dashboard (which also clears
    # pins via the delete cascade). This test then owns the whole dashboard space
    # and asserts on global counts.
    delete_all_dashboards(signoz, token)

    dashboard_requests = [
        (
            "lc-alpha",
            "Alpha Overview",
            [{"key": "team", "value": "pulse"}, {"key": "env", "value": "prod"}],
        ),
        (
            "lc-beta",
            "Beta Overview",
            [{"key": "team", "value": "pulse"}, {"key": "env", "value": "dev"}],
        ),
        (
            "lc-gamma",
            "Gamma Storage",
            [{"key": "team", "value": "storage"}, {"key": "env", "value": "prod"}],
        ),
        (
            "lc-delta",
            "Delta Storage",
            [
                {"key": "team", "value": "storage"},
                {"key": "env", "value": "dev"},
                {"key": "tier", "value": "critical"},
            ],
        ),
        (
            "lc-epsilon",
            "Epsilon Metrics",
            [
                {"key": "team", "value": "metrics"},
                {"key": "env", "value": "staging"},
                {"key": "tier", "value": "critical"},
            ],
        ),
        (
            "lc-zeta",
            "Zeta Overview",
            [{"key": "team", "value": "pulse"}, {"key": "env", "value": "staging"}],
        ),
    ]

    # ── stage 1: create ──────────────────────────────────────────────────────
    ids: dict[str, str] = {}
    for name, display, tags in dashboard_requests:
        response = requests.post(
            signoz.self.host_configs["8080"].get(BASE_URL),
            json={
                "schemaVersion": "v6",
                "name": name,
                "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": display}, "links": []},
                "tags": tags,
            },
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.CREATED, response.text
        ids[name] = response.json()["data"]["id"]

    # TODO: re-enable once the dashboard name unique index lands — creating a
    # second dashboard with an existing name should conflict (409). Until the
    # index exists, duplicate names are silently allowed.
    # response = requests.post(
    #     signoz.self.host_configs["8080"].get(_BASE),
    #     json={"schemaVersion": "v6", "name": "lc-alpha",
    #           "spec": {"display": {"name": "Alpha Dupe"}}, "tags": []},
    #     headers={"Authorization": f"Bearer {token}"},
    #     timeout=5,
    # )
    # assert response.status_code == HTTPStatus.CONFLICT, response.text

    # ── stage 2: get one and verify the round-tripped shape ──────────────────
    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-alpha']}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    alpha = response.json()["data"]
    assert alpha["id"] == ids["lc-alpha"]
    assert alpha["name"] == "lc-alpha"
    assert alpha["spec"]["display"]["name"] == "Alpha Overview"
    assert alpha["schemaVersion"] == "v6"
    assert alpha["source"] == "user"
    assert alpha["locked"] is False
    # tags round-trip in the order sent — no reordering, no drift
    assert alpha["tags"] == [
        {"key": "team", "value": "pulse"},
        {"key": "env", "value": "prod"},
    ]

    # ── stage 3: list everything ─────────────────────────────────────────────
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
        params={"limit": 200},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    body = response.json()
    assert body["data"]["total"] == 6
    assert {d["spec"]["display"]["name"] for d in body["data"]["dashboards"]} == {
        "Alpha Overview",
        "Beta Overview",
        "Gamma Storage",
        "Delta Storage",
        "Epsilon Metrics",
        "Zeta Overview",
    }
    # per-dashboard tags also round-trip in the order sent
    delta = next(d for d in body["data"]["dashboards"] if d["spec"]["display"]["name"] == "Delta Storage")
    assert delta["tags"] == [
        {"key": "team", "value": "storage"},
        {"key": "env", "value": "dev"},
        {"key": "tier", "value": "critical"},
    ]
    # top-level tags = org-wide distinct tag set, sorted case-insensitively
    # by (key, value). Asserting the exact list (not a set) locks in the sort.
    assert body["data"]["tags"] == [
        {"key": "env", "value": "dev"},
        {"key": "env", "value": "prod"},
        {"key": "env", "value": "staging"},
        {"key": "team", "value": "metrics"},
        {"key": "team", "value": "pulse"},
        {"key": "team", "value": "storage"},
        {"key": "tier", "value": "critical"},
    ]
    # reserved keywords = the filterable column-level DSL keys, sorted
    # alphabetically. Static (independent of the dashboards), so this is the
    # full expected set.
    assert body["data"]["reservedKeywords"] == [
        "created_at",
        "created_by",
        "description",
        "locked",
        "name",
        "updated_at",
    ]

    # ── stage 4: filter DSL ──────────────────────────────────────────────────
    cases = [
        (
            "team = 'pulse'",
            {"Alpha Overview", "Beta Overview", "Zeta Overview"},
        ),
        (
            "env = 'prod'",
            {"Alpha Overview", "Gamma Storage"},
        ),
        (
            "name CONTAINS 'Overview'",
            {"Alpha Overview", "Beta Overview", "Zeta Overview"},
        ),
        (
            "env IN ['dev', 'test']",
            {"Beta Overview", "Delta Storage"},
        ),
        (
            "name LIKE 'Delta%'",
            {"Delta Storage"},
        ),
        (
            "team LIKE 'stor%'",
            {"Gamma Storage", "Delta Storage"},
        ),
        (
            "name ILIKE '%storage'",
            {"Gamma Storage", "Delta Storage"},
        ),
        (
            "name NOT CONTAINS 'Overview'",
            {"Gamma Storage", "Delta Storage", "Epsilon Metrics"},
        ),
        (
            "name NOT LIKE '%Storage'",
            {
                "Alpha Overview",
                "Beta Overview",
                "Epsilon Metrics",
                "Zeta Overview",
            },
        ),
        (
            "name NOT ILIKE 'alpha%'",
            {
                "Beta Overview",
                "Gamma Storage",
                "Delta Storage",
                "Epsilon Metrics",
                "Zeta Overview",
            },
        ),
        (
            "team = 'pulse' AND env = 'prod'",
            {"Alpha Overview"},
        ),
        (
            "team = 'storage' OR env = 'staging'",
            {
                "Gamma Storage",
                "Delta Storage",
                "Epsilon Metrics",
                "Zeta Overview",
            },
        ),
        (
            "tier EXISTS",
            {"Delta Storage", "Epsilon Metrics"},
        ),
        (
            "tier NOT EXISTS",
            {
                "Alpha Overview",
                "Beta Overview",
                "Gamma Storage",
                "Zeta Overview",
            },
        ),
        (
            "NOT team = 'pulse'",
            {"Gamma Storage", "Delta Storage", "Epsilon Metrics"},
        ),
        (
            "(team = 'pulse' OR team = 'storage') AND env = 'prod'",
            {"Alpha Overview", "Gamma Storage"},
        ),
        (
            "NOT (team = 'storage' OR env = 'staging')",
            {"Alpha Overview", "Beta Overview"},
        ),
        (
            "team IN ['pulse', 'metrics'] AND tier EXISTS",
            {"Epsilon Metrics"},
        ),
        (
            "name CONTAINS 'Storage' AND env = 'dev'",
            {"Delta Storage"},
        ),
    ]
    for query, expected in cases:
        response = requests.get(
            signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
            params={"query": query, "limit": 200},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        assert {d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]} == expected, query

    # ── stage 5: free-text search (bare-word terms) ──────────────────────────
    # A bare word is a case-insensitive substring search over the name and every
    # tag key/value. Consecutive words are separate terms AND'd together (implicit
    # AND); a quoted token matches the whole phrase; and a term composes with
    # comparisons via AND/OR.
    free_text_cases = [
        # name substring, matched case-insensitively
        ("overview", {"Alpha Overview", "Beta Overview", "Zeta Overview"}),
        # matches a name substring on some rows and a tag value on the same rows
        ("storage", {"Gamma Storage", "Delta Storage"}),
        # tag value only (no name contains "pulse")
        ("pulse", {"Alpha Overview", "Beta Overview", "Zeta Overview"}),
        # tag value only
        ("critical", {"Delta Storage", "Epsilon Metrics"}),
        # tag key only
        ("tier", {"Delta Storage", "Epsilon Metrics"}),
        # tag key present on every dashboard
        (
            "env",
            {
                "Alpha Overview",
                "Beta Overview",
                "Gamma Storage",
                "Delta Storage",
                "Epsilon Metrics",
                "Zeta Overview",
            },
        ),
        # two words AND'd: only Delta matches both "delta" and "storage"
        ("delta storage", {"Delta Storage"}),
        # two words AND'd with no dashboard matching both
        ("overview storage", set()),
        # a quoted token matches the whole phrase
        ('"Alpha Overview"', {"Alpha Overview"}),
        # a free-text term AND'd with a comparison (the reviewer's case)
        ("pulse AND env = 'prod'", {"Alpha Overview"}),
        # a free-text term OR'd with a comparison
        (
            "storage OR env = 'staging'",
            {"Gamma Storage", "Delta Storage", "Epsilon Metrics", "Zeta Overview"},
        ),
        # no match anywhere
        ("nonexistent", set()),
        # NOT over a term nothing matches returns everything — including these
        # description-less dashboards, which a negated search must not exclude.
        (
            "NOT payment",
            {
                "Alpha Overview",
                "Beta Overview",
                "Gamma Storage",
                "Delta Storage",
                "Epsilon Metrics",
                "Zeta Overview",
            },
        ),
    ]
    for query, expected in free_text_cases:
        response = requests.get(
            signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
            params={"query": query, "limit": 200},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        assert {d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]} == expected, query

    # ── stage 6: name sort honours order ─────────────────────────────────────
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
        params={"sort": "name", "order": "asc", "limit": 200},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert [d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]] == [
        "Alpha Overview",
        "Beta Overview",
        "Delta Storage",
        "Epsilon Metrics",
        "Gamma Storage",
        "Zeta Overview",
    ]
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
        params={"sort": "name", "order": "desc", "limit": 200},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert [d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]] == [
        "Zeta Overview",
        "Gamma Storage",
        "Epsilon Metrics",
        "Delta Storage",
        "Beta Overview",
        "Alpha Overview",
    ]

    # ── stage 7: pinning floats a dashboard to the top of any ordering ───────
    assert (
        requests.put(
            signoz.self.host_configs["8080"].get(f"/api/v2/users/me/dashboards/{ids['lc-gamma']}/pins"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NO_CONTENT
    )
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
        params={"sort": "name", "order": "asc", "limit": 200},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    dashboards = response.json()["data"]["dashboards"]
    assert dashboards[0]["name"] == "lc-gamma"
    assert dashboards[0]["pinned"] is True
    assert all(d["pinned"] is False for d in dashboards[1:])

    # the pure list is user-independent: the same pin neither reorders it (gamma
    # stays in natural name order, not floated to the top) nor adds a pinned field.
    response = requests.get(
        signoz.self.host_configs["8080"].get(BASE_URL),
        params={"sort": "name", "order": "asc", "limit": 200},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert [d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]] == [
        "Alpha Overview",
        "Beta Overview",
        "Delta Storage",
        "Epsilon Metrics",
        "Gamma Storage",
        "Zeta Overview",
    ]
    assert all("pinned" not in d for d in response.json()["data"]["dashboards"])

    # ── stage 8: unpinning restores the natural ordering ─────────────────────
    assert (
        requests.delete(
            signoz.self.host_configs["8080"].get(f"/api/v2/users/me/dashboards/{ids['lc-gamma']}/pins"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NO_CONTENT
    )
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
        params={"sort": "name", "order": "asc", "limit": 200},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert [d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]] == [
        "Alpha Overview",
        "Beta Overview",
        "Delta Storage",
        "Epsilon Metrics",
        "Gamma Storage",
        "Zeta Overview",
    ]

    # ── stage 9: update mutates the spec but keeps the immutable name ────────
    update_body = {
        "schemaVersion": "v6",
        "name": "lc-alpha",
        "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Alpha Overview"}, "links": []},
        "tags": [
            {"key": "team", "value": "pulse"},
            {"key": "env", "value": "prod"},
        ],
    }
    update_body["spec"]["display"]["description"] = "now with a description"
    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-alpha']}"),
        json=update_body,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-alpha']}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.json()["data"]["spec"]["display"]["description"] == "now with a description"

    # free-text search also matches the description (only Alpha has one now);
    # quoted so the phrase matches as one substring rather than per-word
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
        params={"query": '"now with a description"', "limit": 200},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert {d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]} == {"Alpha Overview"}

    # ── stage 10: a locked dashboard rejects updates until unlocked ──────────
    assert (
        requests.put(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-beta']}/lock"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NO_CONTENT
    )
    beta_body = {
        "schemaVersion": "v6",
        "name": "lc-beta",
        "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Beta Overview"}, "links": []},
        "tags": [{"key": "team", "value": "pulse"}, {"key": "env", "value": "dev"}],
    }
    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-beta']}"),
        json=beta_body,
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.BAD_REQUEST
    assert (
        requests.delete(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-beta']}/lock"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NO_CONTENT
    )
    assert (
        requests.put(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-beta']}"),
            json=beta_body,
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.OK
    )

    # ── stage 11: delete removes the dashboard from get and list ─────────────
    assert (
        requests.delete(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-gamma']}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NO_CONTENT
    )
    assert (
        requests.get(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-gamma']}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NOT_FOUND
    )
    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
        params={"limit": 200},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.json()["data"]["total"] == 5
    assert {d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]} == {
        "Alpha Overview",
        "Beta Overview",
        "Delta Storage",
        "Epsilon Metrics",
        "Zeta Overview",
    }

    # ── stage 12: clone suffixes the display name and mints a new, retrievable one ─
    response = requests.post(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{ids['lc-alpha']}/clone"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    clone = response.json()["data"]
    assert clone["id"] != ids["lc-alpha"]
    assert clone["name"] != "lc-alpha"  # internal name is regenerated
    assert clone["spec"]["display"]["name"] == "Alpha Overview - Copy"  # Copy suffix appended
    assert clone["source"] == "user"
    assert clone["locked"] is False

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{clone['id']}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["id"] == clone["id"]


def test_dashboard_v2_tag_order_round_trips(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    """Tags must round-trip in the order the client sent them across every write
    path — create, update, patch — so GitOps/Terraform state never drifts."""
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    def tags_of(response: requests.Response) -> list[dict]:
        return response.json()["data"]["tags"]

    # ── create with tags in a deliberate order; "env" repeats with two values ─
    created_order = [
        {"key": "team", "value": "pulse"},
        {"key": "env", "value": "prod"},
        {"key": "env", "value": "staging"},
        {"key": "tier", "value": "critical"},
    ]
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={"schemaVersion": "v6", "name": "tag-order", "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Tag Order"}, "links": []}, "tags": created_order},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    dashboard_id = response.json()["data"]["id"]
    assert tags_of(response) == created_order

    # ── get echoes the same order ────────────────────────────────────────────
    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert tags_of(response) == created_order

    # ── update reordered; the two "env" values land at non-adjacent positions ─
    reordered = [
        {"key": "tier", "value": "critical"},
        {"key": "env", "value": "staging"},
        {"key": "team", "value": "pulse"},
        {"key": "env", "value": "prod"},
    ]
    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
        json={"schemaVersion": "v6", "name": "tag-order", "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Tag Order"}, "links": []}, "tags": reordered},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert tags_of(response) == reordered

    # ── patch appends a new tag (a third "env" value); it lands at the end ────
    response = requests.patch(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
        json=[{"op": "add", "path": "/tags/-", "value": {"key": "env", "value": "dev"}}],
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert tags_of(response) == reordered + [{"key": "env", "value": "dev"}]

    # ── update reorders everything and adds another new tag → all in the new order ─
    # "env" now carries three interleaved values
    new_order = [
        {"key": "env", "value": "prod"},
        {"key": "team", "value": "pulse"},
        {"key": "env", "value": "dev"},
        {"key": "tier", "value": "critical"},
        {"key": "env", "value": "staging"},
        {"key": "team", "value": "storage"},
    ]
    response = requests.put(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
        json={"schemaVersion": "v6", "name": "tag-order", "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": "Tag Order"}, "links": []}, "tags": new_order},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert tags_of(response) == new_order

    # ── and the final order persists on a fresh read ─────────────────────────
    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    assert tags_of(response) == new_order


def test_dashboard_v2_pin_limit(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    max_pinned = 10

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    # Wipe the dashboard space (see lifecycle) so the per-user pin cap this test
    # asserts against starts empty — deleting dashboards clears their pins.
    delete_all_dashboards(signoz, token)

    ids: list[str] = []
    for i in range(max_pinned + 1):
        response = requests.post(
            signoz.self.host_configs["8080"].get(BASE_URL),
            json={
                "schemaVersion": "v6",
                "name": f"pl-{i}",
                "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": f"Pin Limit {i}"}, "links": []},
                "tags": [],
            },
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.CREATED, response.text
        ids.append(response.json()["data"]["id"])

    # pinning up to the limit succeeds
    for dashboard_id in ids[:max_pinned]:
        assert (
            requests.put(
                signoz.self.host_configs["8080"].get(f"/api/v2/users/me/dashboards/{dashboard_id}/pins"),
                headers={"Authorization": f"Bearer {token}"},
                timeout=5,
            ).status_code
            == HTTPStatus.NO_CONTENT
        )

    # re-pinning an already-pinned dashboard is an idempotent no-op, even at the limit
    assert (
        requests.put(
            signoz.self.host_configs["8080"].get(f"/api/v2/users/me/dashboards/{ids[0]}/pins"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NO_CONTENT
    )

    # the 11th distinct pin is rejected with the typed limit error
    response = requests.put(
        signoz.self.host_configs["8080"].get(f"/api/v2/users/me/dashboards/{ids[max_pinned]}/pins"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CONFLICT, response.text
    assert response.json()["error"]["code"] == "pinned_dashboard_limit_hit"

    # unpinning frees a slot, so the previously-rejected dashboard can now be pinned
    assert (
        requests.delete(
            signoz.self.host_configs["8080"].get(f"/api/v2/users/me/dashboards/{ids[0]}/pins"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NO_CONTENT
    )
    assert (
        requests.put(
            signoz.self.host_configs["8080"].get(f"/api/v2/users/me/dashboards/{ids[max_pinned]}/pins"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        ).status_code
        == HTTPStatus.NO_CONTENT
    )


# TODO: add an integration test that clones an integration-source dashboard once
# integration dashboards adopt the v2 (perses) flow. Today they're created via the
# v1 path, and the v2 clone endpoint only operates on v6 dashboards — so the
# integration-source branch of clone is unreachable through the API.


# ─── LIKE escaping ───────────────────────────────────────────────────────────
# Backslash is the LIKE escape character, declared explicitly via ESCAPE '\' on
# every emitted LIKE/ILIKE. Postgres defaults to backslash; sqlite has no default
# escape, so without the clause the two dialects disagree on any pattern carrying
# a backslash. Two ways a backslash shows up: CONTAINS injects its own to escape
# the user's % and _ (so `50%` matches literally), and LIKE/ILIKE pass through a
# user-supplied `\%` / `\_`. These cases assert literal-match semantics so a
# dialect that drops the escape fails here. Backslash-bearing queries use raw
# python strings so the backslash reaches the DSL verbatim.


def test_dashboard_v2_like_escaping(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    # Wipe the dashboard space (see lifecycle) so the filter assertions run
    # against only the dashboards this test creates.
    delete_all_dashboards(signoz, token)

    dashboard_requests = [
        ("esc-pct", "Cost 50% Report"),
        ("esc-pct-plain", "Cost 5000 Report"),
        ("esc-underscore", "user_id panel"),
        ("esc-underscore-wild", "userXid panel"),
    ]
    for name, display in dashboard_requests:
        response = requests.post(
            signoz.self.host_configs["8080"].get(BASE_URL),
            json={
                "schemaVersion": "v6",
                "name": name,
                "spec": {"variables": [], "panels": {}, "layouts": [], "display": {"name": display}, "links": []},
                "tags": [],
            },
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.CREATED, response.text

    cases = [
        (
            "name CONTAINS '50%'",
            {"Cost 50% Report"},
        ),
        (
            "name CONTAINS 'user_id'",
            {"user_id panel"},
        ),
        (
            "name NOT CONTAINS '50%'",
            {"Cost 5000 Report", "user_id panel", "userXid panel"},
        ),
        (
            r"name LIKE 'Cost 50\% Report'",
            {"Cost 50% Report"},
        ),
        (
            r"name ILIKE 'cost 50\% report'",
            {"Cost 50% Report"},
        ),
        (
            r"name LIKE 'user\_id panel'",
            {"user_id panel"},
        ),
        (
            r"name NOT LIKE 'user\_id panel'",
            {"Cost 50% Report", "Cost 5000 Report", "userXid panel"},
        ),
    ]
    for query, expected in cases:
        response = requests.get(
            signoz.self.host_configs["8080"].get("/api/v2/users/me/dashboards"),
            params={"query": query, "limit": 200},
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        assert {d["spec"]["display"]["name"] for d in response.json()["data"]["dashboards"]} == expected, query


# ─── get dashboards by metric name (v3) ──────────────────────────────────────


def test_dashboard_v2_get_by_metric_name(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_metrics: Callable[[list[Metrics]], None],
) -> None:
    """The v3 endpoint shortlists dashboards via a coarse data prefilter, then
    confirms matches by parsing the typed v2 panels. It must find the metric in
    builder, promql, and clickhouse queries, and must NOT report a dashboard where
    the metric appears only in panel names (the prefilter matches but the parse
    rejects it)."""
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    delete_all_dashboards(signoz, token)

    target_metric = "system.network.dropped"
    decoy_metric = "system.network.io"

    # The endpoint gates on metric existence (checkMetricExists reads
    # signoz_metrics.distributed_metadata), so seed the target metric there. A
    # label is required for a metadata row to be written.
    insert_metrics(
        [
            Metrics(
                metric_name=target_metric,
                labels={"host.name": "test-host"},
                temporality="Cumulative",
                value=1.0,
            )
        ]
    )

    # D1: a single builder query referencing the target metric.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "by-metric-builder",
            "spec": {
                "variables": [],
                "layouts": [],
                "display": {"name": "by-metric-builder"},
                "links": [],
                "panels": {
                    "p-builder": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "D1 builder target"},
                            "links": [],
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/BuilderQuery",
                                            "spec": {
                                                "name": "A",
                                                "signal": "metrics",
                                                "aggregations": [
                                                    {
                                                        "metricName": target_metric,
                                                        "timeAggregation": "rate",
                                                        "spaceAggregation": "sum",
                                                    }
                                                ],
                                            },
                                        }
                                    },
                                }
                            ],
                        },
                    }
                },
            },
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    d1_id = response.json()["data"]["id"]

    # D2: one clickhouse panel and one promql panel, both referencing the target
    # metric (one query per panel is enforced by validation). Two matching panels
    # in one dashboard also guards against a dashboard/widget being returned twice.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "by-metric-ch-promql",
            "spec": {
                "variables": [],
                "layouts": [],
                "display": {"name": "by-metric-ch-promql"},
                "links": [],
                "panels": {
                    "p-ch": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "D2 clickhouse target"},
                            "links": [],
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/ClickHouseSQL",
                                            "spec": {
                                                "name": "A",
                                                "query": f"select * from signoz_metrics.distributed_samples_v4 where metric_name IN ['{target_metric}']",
                                            },
                                        }
                                    },
                                }
                            ],
                        },
                    },
                    "p-promql": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "D2 promql target"},
                            "links": [],
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/PromQLQuery",
                                            "spec": {
                                                "name": "A",
                                                "query": f'sum(rate({{"{target_metric}"}}[5m]))',
                                            },
                                        }
                                    },
                                }
                            ],
                        },
                    },
                },
            },
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    d2_id = response.json()["data"]["id"]

    # D3: a promql-only dashboard referencing the target metric, so a promql
    # extraction regression is caught independently of the clickhouse path above.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "by-metric-promql",
            "spec": {
                "variables": [],
                "layouts": [],
                "display": {"name": "by-metric-promql"},
                "links": [],
                "panels": {
                    "p-promql": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "D3 promql target"},
                            "links": [],
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/PromQLQuery",
                                            "spec": {
                                                "name": "A",
                                                "query": f'sum(rate({{"{target_metric}"}}[5m]))',
                                            },
                                        }
                                    },
                                }
                            ],
                        },
                    }
                },
            },
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    d3_id = response.json()["data"]["id"]

    # D4: all three query types, but the target name appears only in the panel
    # names; the queries reference a decoy metric. The data prefilter matches
    # (panel names contain the target), but parsing the queries must not associate
    # the target metric, so this dashboard must be excluded from the result.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": "by-metric-false-positive",
            "spec": {
                "variables": [],
                "layouts": [],
                "display": {"name": "by-metric-false-positive"},
                "links": [],
                "panels": {
                    "p-builder": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": f"{target_metric} builder"},
                            "links": [],
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/BuilderQuery",
                                            "spec": {
                                                "name": "A",
                                                "signal": "metrics",
                                                "aggregations": [
                                                    {
                                                        "metricName": decoy_metric,
                                                        "timeAggregation": "rate",
                                                        "spaceAggregation": "sum",
                                                    }
                                                ],
                                            },
                                        }
                                    },
                                }
                            ],
                        },
                    },
                    "p-ch": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": f"{target_metric} clickhouse"},
                            "links": [],
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/ClickHouseSQL",
                                            "spec": {
                                                "name": "A",
                                                "query": f"select * from signoz_metrics.distributed_samples_v4 where metric_name IN ['{decoy_metric}']",
                                            },
                                        }
                                    },
                                }
                            ],
                        },
                    },
                    "p-promql": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": f"{target_metric} promql"},
                            "links": [],
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/PromQLQuery",
                                            "spec": {
                                                "name": "A",
                                                "query": f'sum(rate({{"{decoy_metric}"}}[5m]))',
                                            },
                                        }
                                    },
                                }
                            ],
                        },
                    },
                },
            },
            "tags": [],
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    d4_id = response.json()["data"]["id"]

    response = requests.get(
        signoz.self.host_configs["8080"].get("/api/v3/metrics/dashboards"),
        params={"metricName": target_metric},
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    dashboards = response.json()["data"]["dashboards"]

    # No dashboard/panel should be returned more than once.
    pairs = [(d["dashboardId"], d["panelId"]) for d in dashboards]
    assert len(pairs) == len(set(pairs))

    # D1 (1 panel) + D2 (2 panels) + D3 (1 promql panel) match; D4 (target only in
    # panel names) does not.
    assert {d["dashboardId"] for d in dashboards} == {d1_id, d2_id, d3_id}
    assert d4_id not in {d["dashboardId"] for d in dashboards}

    by_dashboard: dict[str, list[str]] = {}
    for d in dashboards:
        by_dashboard.setdefault(d["dashboardId"], []).append(d["panelName"])
    assert sorted(by_dashboard[d1_id]) == ["D1 builder target"]
    assert sorted(by_dashboard[d2_id]) == ["D2 clickhouse target", "D2 promql target"]
    assert sorted(by_dashboard[d3_id]) == ["D3 promql target"]


# ─── aggregation expression validation ───────────────────────────────────────


def test_dashboard_v2_rejects_comma_separated_aggregation(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    """The querier never splits aggregation expressions, so each aggregation entry must
    be a single function call. A comma-separated expression ("count(), sum(...)") is
    rejected at create time; the pre-split form of the same panel is accepted."""
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    def make_dashboard(aggregations: list[dict]) -> dict:
        return {
            "schemaVersion": "v6",
            "name": f"agg-{uuid.uuid4().hex[:8]}",
            "tags": [],
            "spec": {
                "variables": [],
                "layouts": [],
                "display": {"name": "Aggregation"},
                "links": [],
                "panels": {
                    "p-agg": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "agg"},
                            "links": [],
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/BuilderQuery",
                                            "spec": {"name": "A", "signal": "logs", "aggregations": aggregations},
                                        }
                                    },
                                }
                            ],
                        },
                    }
                },
            },
        }

    # a single comma-separated expression is rejected
    rejected = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=make_dashboard([{"expression": "count(), sum(latency_ms)"}]),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert rejected.status_code == HTTPStatus.BAD_REQUEST, rejected.text
    assert "single function call" in rejected.text, rejected.text

    # the pre-split form of the same panel is accepted
    accepted = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=make_dashboard([{"expression": "count()"}, {"expression": "sum(latency_ms)"}]),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert accepted.status_code == HTTPStatus.CREATED, accepted.text

    # a single call whose string literal contains parentheses is accepted (the check
    # parses rather than counting "word(", so it does not mistake ')...(' for a second call)
    literal_parens = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=make_dashboard([{"expression": "countIf(body = 'a)b(c)')"}]),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    assert literal_parens.status_code == HTTPStatus.CREATED, literal_parens.text

    for dashboard_id in (accepted.json()["data"]["id"], literal_parens.json()["data"]["id"]):
        requests.delete(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )


# ─── round-trip serialization of zero-valued fields ──────────────────────────
# A minimal dashboard stripped from SigNoz/dashboards (cicd-perses.json), whose
# NumberPanel carries a real `threshold value: 0`. It packs every field whose zero
# value the create -> GET round-trip must preserve: thresholds with value 0 (which
# the required-tag validation used to reject on create), builder slices set to an
# explicit [] that must echo back as [] (yet stay absent, never null, when unset),
# and scalars disabled/legend that must always echo false/"".
#
# It also covers the spec-wide zero values: a display description "", a text
# variable's constant false, a list variable's customAllValue/capturingRegexp "",
# an explicit [] of panel links, and a link whose own zero-valued fields
# (name/tooltip "", renderVariables/targetBlank false) must echo back.


def test_dashboard_v2_roundtrip_preserves_zero_values(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}

    dashboard = {
        "schemaVersion": "v6",
        # image (dashboard-level) and spec duration/refreshInterval each
        # round-trip their zero value ("") rather than being dropped.
        "image": "",
        "name": "roundtrip-zero-values",
        "tags": [],
        "spec": {
            "layouts": [],
            "display": {"name": "Roundtrip Zero Values", "description": ""},
            "duration": "",
            "refreshInterval": "",
            "variables": [
                # TextVariable: constant false must echo back (not be dropped).
                {"kind": "TextVariable", "spec": {"display": {"name": "tv"}, "value": "x", "constant": False, "name": "tv"}},
                # ListVariable: customAllValue / capturingRegexp "" must echo back.
                {
                    "kind": "ListVariable",
                    "spec": {
                        "display": {"name": "lv"},
                        "allowAllValue": False,
                        "allowMultiple": False,
                        "customAllValue": "",
                        "capturingRegexp": "",
                        "plugin": {"kind": "signoz/DynamicVariable", "spec": {"name": "service.name", "signal": "metrics"}},
                        "name": "lv",
                    },
                },
            ],
            # Dashboard-level link with zero-valued inner fields: the replicated Link
            # type must echo name/tooltip "" and renderVariables/targetBlank false.
            "links": [{"url": "https://example.com", "name": "", "tooltip": "", "renderVariables": False, "targetBlank": False}],
            "panels": {
                # NumberPanel: ComparisonThreshold value 0 + a builder query whose
                # zero-valued slices/scalars are all set explicitly.
                "number": {
                    "kind": "Panel",
                    "spec": {
                        "display": {"name": "number"},
                        # Explicit empty panel links must round-trip as [].
                        "links": [],
                        "plugin": {
                            "kind": "signoz/NumberPanel",
                            "spec": {"thresholds": [{"value": 0, "operator": "above_or_equal", "color": "#c2780b", "format": "background"}]},
                        },
                        "queries": [
                            {
                                "kind": "scalar",
                                "spec": {
                                    "plugin": {
                                        "kind": "signoz/BuilderQuery",
                                        "spec": {
                                            "name": "A",
                                            "signal": "logs",
                                            "aggregations": [{"expression": "count()"}],
                                            "disabled": False,
                                            "legend": "",
                                            "groupBy": [],
                                            "order": [],
                                            "selectFields": [],
                                            "functions": [],
                                        },
                                    }
                                },
                            }
                        ],
                    },
                },
                # TimeSeriesPanel: ThresholdWithLabel value 0 + a bare builder query
                # whose unset slices must be omitted (not null) on read-back.
                "timeseries": {
                    "kind": "Panel",
                    "spec": {
                        "display": {"name": "timeseries"},
                        "links": [],
                        "plugin": {
                            "kind": "signoz/TimeSeriesPanel",
                            "spec": {"thresholds": [{"value": 0, "color": "#c2780b"}]},
                        },
                        "queries": [
                            {
                                "kind": "time_series",
                                "spec": {
                                    "plugin": {
                                        "kind": "signoz/BuilderQuery",
                                        "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]},
                                    }
                                },
                            }
                        ],
                    },
                },
                # PromQL query: legend/disabled must echo "" / false.
                "promql": {
                    "kind": "Panel",
                    "spec": {
                        "display": {"name": "promql"},
                        "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                        "queries": [
                            {
                                "kind": "time_series",
                                "spec": {
                                    "plugin": {
                                        "kind": "signoz/PromQLQuery",
                                        "spec": {"name": "A", "query": "up", "disabled": False, "legend": ""},
                                    }
                                },
                            }
                        ],
                    },
                },
                # ClickHouse query: legend/disabled must echo "" / false.
                "clickhouse": {
                    "kind": "Panel",
                    "spec": {
                        "display": {"name": "clickhouse"},
                        "links": [],
                        "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                        "queries": [
                            {
                                "kind": "time_series",
                                "spec": {
                                    "plugin": {
                                        "kind": "signoz/ClickHouseSQL",
                                        "spec": {"name": "A", "query": "SELECT 1", "disabled": False, "legend": ""},
                                    }
                                },
                            }
                        ],
                    },
                },
            },
        },
    }

    # Create also asserts Bug 1: a threshold with value 0 is no longer rejected.
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=dashboard,
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    dashboard_id = response.json()["data"]["id"]

    try:
        response = requests.get(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
            headers=headers,
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        result_data = response.json()["data"]
        result_spec = result_data["spec"]
        panels = result_spec["panels"]
        variables = {v["kind"]: v["spec"] for v in result_spec["variables"]}
        link = result_spec["links"][0]

        def query_spec(panel_id: str) -> dict:
            return panels[panel_id]["spec"]["queries"][0]["spec"]["plugin"]["spec"]

        def threshold(panel_id: str) -> dict:
            return panels[panel_id]["spec"]["plugin"]["spec"]["thresholds"][0]

        number = query_spec("number")
        timeseries = query_spec("timeseries")
        promql = query_spec("promql")
        clickhouse = query_spec("clickhouse")

        # A value the create round-trips back verbatim: (description, actual, expected).
        roundtrip_cases = [
            ("comparison threshold value 0", threshold("number")["value"], 0),
            ("threshold-with-label value 0", threshold("timeseries")["value"], 0),
            ("builder disabled false", number["disabled"], False),
            ("builder legend empty", number["legend"], ""),
            ("builder empty groupBy", number["groupBy"], []),
            ("builder empty order", number["order"], []),
            ("builder empty selectFields", number["selectFields"], []),
            ("builder empty functions", number["functions"], []),
            ("bare builder disabled false", timeseries["disabled"], False),
            ("bare builder legend empty", timeseries["legend"], ""),
            ("promql disabled false", promql["disabled"], False),
            ("promql legend empty", promql["legend"], ""),
            ("clickhouse disabled false", clickhouse["disabled"], False),
            ("clickhouse legend empty", clickhouse["legend"], ""),
            ("dashboard display description empty", result_spec["display"]["description"], ""),
            ("text variable constant false", variables["TextVariable"]["constant"], False),
            ("list variable customAllValue empty", variables["ListVariable"]["customAllValue"], ""),
            ("list variable capturingRegexp empty", variables["ListVariable"]["capturingRegexp"], ""),
            ("panel empty links round-trip", panels["number"]["spec"]["links"], []),
            ("dashboard link name empty", link["name"], ""),
            ("dashboard link tooltip empty", link["tooltip"], ""),
            ("dashboard link renderVariables false", link["renderVariables"], False),
            ("dashboard link targetBlank false", link["targetBlank"], False),
            ("dashboard image empty", result_data["image"], ""),
            ("spec duration empty", result_spec["duration"], ""),
            ("spec refreshInterval empty", result_spec["refreshInterval"], ""),
        ]
        for description, actual, expected in roundtrip_cases:
            assert actual == expected, description

        # An unset slice is omitted, never serialized as null: (description, spec, key).
        absent_cases = [
            ("bare builder omits groupBy", timeseries, "groupBy"),
            ("bare builder omits order", timeseries, "order"),
            ("bare builder omits selectFields", timeseries, "selectFields"),
            ("bare builder omits functions", timeseries, "functions"),
        ]
        for description, spec, key in absent_cases:
            assert key not in spec, description

        # links is optional: an explicit [] round-trips as [], while an omitted
        # links reads back as null.
        assert panels["timeseries"]["spec"]["links"] == [], "explicit panel links round-trip as []"
        assert panels["promql"]["spec"]["links"] is None, "omitted panel links read back as null"
    finally:
        requests.delete(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
            headers=headers,
            timeout=5,
        )


# ─── enum defaulting: absent applies the default, explicit "" is rejected ─────
# The v2 dashboard enums (timePreference, decimalPrecision, lineInterpolation,
# lineStyle, fillMode, legend position/mode, comparison operator, threshold
# format, list-variable sort) apply their default only when the field is omitted
# entirely: UnmarshalJSON never runs, so the zero value marshals back as the
# default. An explicit "" is validated like any other string and, since "" is
# never an allowed enum member, rejected.


def test_dashboard_v2_omitted_enums_apply_defaults(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}

    # The TimeSeriesPanel carries an empty plugin spec (every enum omitted); the
    # NumberPanel threshold omits operator and format. Each must read back as its
    # default.
    dashboard = {
        "schemaVersion": "v6",
        "name": f"enum-{uuid.uuid4().hex[:8]}",
        "tags": [],
        "spec": {
            "variables": [],
            "layouts": [],
            "display": {"name": "Enum"},
            "panels": {
                "ts": {
                    "kind": "Panel",
                    "spec": {
                        "display": {"name": "ts"},
                        "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
                        "queries": [
                            {
                                "kind": "time_series",
                                "spec": {
                                    "plugin": {
                                        "kind": "signoz/BuilderQuery",
                                        "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]},
                                    }
                                },
                            }
                        ],
                        "links": [],
                    },
                },
                "num": {
                    "kind": "Panel",
                    "spec": {
                        "display": {"name": "num"},
                        "plugin": {
                            "kind": "signoz/NumberPanel",
                            "spec": {"thresholds": [{"value": 1, "color": "#c2780b"}]},
                        },
                        "queries": [
                            {
                                "kind": "scalar",
                                "spec": {
                                    "plugin": {
                                        "kind": "signoz/BuilderQuery",
                                        "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]},
                                    }
                                },
                            }
                        ],
                        "links": [],
                    },
                },
            },
            "links": [],
        },
    }

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=dashboard,
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    dashboard_id = response.json()["data"]["id"]

    try:
        response = requests.get(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
            headers=headers,
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        panels = response.json()["data"]["spec"]["panels"]
        ts = panels["ts"]["spec"]["plugin"]["spec"]
        num_threshold = panels["num"]["spec"]["plugin"]["spec"]["thresholds"][0]

        default_cases = [
            ("timePreference", ts["visualization"]["timePreference"], "global_time"),
            ("decimalPrecision", ts["formatting"]["decimalPrecision"], "2"),
            ("lineInterpolation", ts["chartAppearance"]["lineInterpolation"], "spline"),
            ("lineStyle", ts["chartAppearance"]["lineStyle"], "solid"),
            ("fillMode", ts["chartAppearance"]["fillMode"], "none"),
            ("legend position", ts["legend"]["position"], "bottom"),
            ("legend mode", ts["legend"]["mode"], "list"),
            ("comparison operator", num_threshold["operator"], "above"),
            ("threshold format", num_threshold["format"], "text"),
        ]
        for description, actual, expected in default_cases:
            assert actual == expected, description
    finally:
        requests.delete(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
            headers=headers,
            timeout=5,
        )


# Every v2 enum shares the same UnmarshalJSON validation, so one panel enum
# (timePreference) and the list-variable sort are enough to prove an explicit ""
# is rejected; the rest behave identically.
def test_dashboard_v2_rejects_explicit_empty_enum(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}

    bad_dashboards = [
        # A panel scalar enum: timePreference set to "".
        {
            "schemaVersion": "v6",
            "name": f"enum-{uuid.uuid4().hex[:8]}",
            "tags": [],
            "spec": {
                "variables": [],
                "layouts": [],
                "display": {"name": "Enum"},
                "panels": {
                    "p": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "ts"},
                            "plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {"visualization": {"timePreference": ""}}},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/BuilderQuery",
                                            "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]},
                                        }
                                    },
                                }
                            ],
                        },
                    }
                },
            },
        },
        # A variable enum: list-variable sort set to "".
        {
            "schemaVersion": "v6",
            "name": f"enum-{uuid.uuid4().hex[:8]}",
            "tags": [],
            "spec": {
                "panels": {},
                "layouts": [],
                "display": {"name": "Enum"},
                "variables": [
                    {
                        "kind": "ListVariable",
                        "spec": {
                            "display": {"name": "lv"},
                            "allowAllValue": False,
                            "allowMultiple": False,
                            "plugin": {"kind": "signoz/DynamicVariable", "spec": {"name": "service.name", "signal": "metrics"}},
                            "name": "lv",
                            "sort": "",
                        },
                    }
                ],
            },
        },
    ]

    for body in bad_dashboards:
        response = requests.post(
            signoz.self.host_configs["8080"].get(BASE_URL),
            json=body,
            headers=headers,
            timeout=5,
        )
        assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
        assert response.json()["error"]["code"] == "dashboard_invalid_input", response.text


# ─── secondary y axes ────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "panel_kind, plugin_spec, message",
    [
        ("signoz/TimeSeriesPanel", {"axes": {"side": ""}}, 'invalid axis side "": must be `left` or `right`'),
        ("signoz/TimeSeriesPanel", {"axes": {"secondary": [{"id": "a", "side": ""}]}}, 'invalid secondary axis side "": must be `right` or `left`'),
        (
            "signoz/TimeSeriesPanel",
            {"chartAppearance": {"queries": {"A": {"lineStyle": ""}}}},
            'invalid line style "": must be `solid` or `dashed`',
        ),
        (
            "signoz/TimeSeriesPanel",
            {"chartAppearance": {"queries": {"A": {"lineInterpolation": ""}}}},
            'invalid line interpolation "": must be `linear`, `spline`, `step_after`, or `step_before`',
        ),
        ("signoz/TimeSeriesPanel", {"axes": {"secondary": [{"id": "a", "series": []}]}}, "axes.secondary[0].series: must have at least one series"),
        (
            "signoz/TimeSeriesPanel",
            {"axes": {"secondary": [{"id": "a", "series": ["B"]}]}},
            'axes.secondary[0].series: "B" is not a value column of the panel\'s query; value columns: `A`',
        ),
        (
            "signoz/TimeSeriesPanel",
            {"chartAppearance": {"queries": {"B": {"lineStyle": "dashed"}}}},
            'chartAppearance.queries: "B" matches no query of the panel; allowed keys: `A`',
        ),
        (
            "signoz/AreaChartPanel",
            {"axes": {"secondary": [{"id": "a", "series": ["A"]}, {"id": "a", "series": ["B"]}]}},
            'axes.secondary[1].id "a" is already used by another axis',
        ),
        (
            "signoz/BarChartPanel",
            {"axes": {"secondary": [{"id": "a", "series": ["A"]}, {"id": "b", "series": ["A"]}]}},
            'axes.secondary[1].series: "A" is already on axis "a"',
        ),
        (
            "signoz/TimeSeriesPanel",
            {
                "axes": {"secondary": [{"id": "a", "series": ["A"]}]},
                "thresholds": [{"value": 1, "color": "#F1575F", "axisId": "b"}],
            },
            'thresholds[0].axisId "b" matches no axes.secondary id',
        ),
        (
            "signoz/BarChartPanel",
            {"axes": {"secondary": [{"id": "a", "stack": "percent", "series": ["A"]}]}},
            "axes.secondary[0].stack: percent is not available on a bar chart",
        ),
    ],
    ids=[
        "primary_side_empty",
        "secondary_side_empty",
        "line_style_empty",
        "line_interpolation_empty",
        "axis_without_series",
        "axis_series_of_removed_query",
        "appearance_of_removed_query",
        "duplicate_axis_id",
        "series_on_two_axes",
        "threshold_on_unknown_axis",
        "percent_stack_on_bar",
    ],
)
def test_dashboard_v2_rejects_invalid_axes_and_appearance(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    panel_kind: str,
    plugin_spec: dict,
    message: str,
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": f"axes-{uuid.uuid4().hex[:8]}",
            "tags": [],
            "spec": {
                "variables": [],
                "layouts": [],
                "display": {"name": "Axes"},
                "links": [],
                "panels": {
                    "ts": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "ts"},
                            "links": [],
                            "plugin": {"kind": panel_kind, "spec": plugin_spec},
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {
                                        "plugin": {
                                            "kind": "signoz/BuilderQuery",
                                            "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]},
                                        }
                                    },
                                }
                            ],
                        },
                    }
                },
            },
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["code"] == "dashboard_invalid_input", response.text
    assert message in response.json()["error"]["message"], response.text


def test_dashboard_v2_secondary_axes_round_trip(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}

    query = {
        "kind": "time_series",
        "spec": {
            "plugin": {
                "kind": "signoz/BuilderQuery",
                "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]},
            }
        },
    }
    several_queries = {
        "kind": "time_series",
        "spec": {
            "plugin": {
                "kind": "signoz/CompositeQuery",
                "spec": {
                    "queries": [
                        {"type": "builder_query", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]}},
                        {"type": "builder_query", "spec": {"name": "B", "signal": "logs", "disabled": True, "aggregations": [{"expression": "count()"}]}},
                        {
                            "type": "builder_query",
                            "spec": {"name": "C", "signal": "traces", "aggregations": [{"expression": "count()"}, {"expression": "p99(duration_nano)"}]},
                        },
                        {"type": "builder_formula", "spec": {"name": "F1", "expression": "A / B"}},
                    ]
                },
            }
        },
    }
    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json={
            "schemaVersion": "v6",
            "name": f"axes-{uuid.uuid4().hex[:8]}",
            "tags": [],
            "spec": {
                "variables": [],
                "layouts": [],
                "display": {"name": "Axes"},
                "links": [],
                "panels": {
                    "ts": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "ts"},
                            "links": [],
                            "plugin": {
                                "kind": "signoz/TimeSeriesPanel",
                                "spec": {
                                    "chartAppearance": {"queries": {"A": {"lineStyle": "dashed", "showPoints": False}, "B": {}}},
                                    "axes": {
                                        "softMin": 0,
                                        "secondary": [
                                            {
                                                "id": "lat",
                                                "unit": "ms",
                                                "softMax": 1000,
                                                "series": ["B", "C.p99(duration_nano)"],
                                            },
                                            {
                                                "id": "pct",
                                                "unit": "",
                                                "side": "left",
                                                "softMin": None,
                                                "isLogScale": True,
                                                "series": ["F1"],
                                            },
                                            {"id": "bare", "series": ["C.count()"]},
                                        ],
                                    },
                                    "thresholds": [
                                        {"value": 500, "color": "#F1575F", "label": "p99 SLO", "axisId": "lat"},
                                        {"value": 1000, "unit": "", "color": "#25E192", "label": "", "axisId": ""},
                                        {"value": 2000, "color": "#25E192"},
                                    ],
                                },
                            },
                            "queries": [several_queries],
                        },
                    },
                    "clickhouse": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "clickhouse"},
                            "links": [],
                            "plugin": {
                                "kind": "signoz/TimeSeriesPanel",
                                "spec": {
                                    "chartAppearance": {"queries": {}},
                                    "axes": {"secondary": [{"id": "a", "series": ["any_column"]}]},
                                },
                            },
                            "queries": [
                                {
                                    "kind": "time_series",
                                    "spec": {"plugin": {"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 1"}}},
                                }
                            ],
                        },
                    },
                    "bar": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "bar"},
                            "links": [],
                            "plugin": {"kind": "signoz/BarChartPanel", "spec": {"axes": {"side": "right", "secondary": []}}},
                            "queries": [query],
                        },
                    },
                    "area": {
                        "kind": "Panel",
                        "spec": {
                            "display": {"name": "area"},
                            "links": [],
                            "plugin": {"kind": "signoz/AreaChartPanel", "spec": {}},
                            "queries": [query],
                        },
                    },
                },
            },
        },
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    dashboard_id = response.json()["data"]["id"]

    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.OK, response.text
    panels = response.json()["data"]["spec"]["panels"]
    ts = panels["ts"]["spec"]["plugin"]["spec"]

    assert ts["chartAppearance"]["queries"] == {"A": {"lineStyle": "dashed", "showPoints": False}, "B": {}}
    assert panels["area"]["spec"]["plugin"]["spec"]["chartAppearance"]["queries"] is None, "omitted queries read back as null"
    clickhouse = panels["clickhouse"]["spec"]["plugin"]["spec"]
    assert clickhouse["chartAppearance"]["queries"] == {}, "explicit empty queries round-trip as {}"
    assert clickhouse["axes"]["secondary"][0]["series"] == ["any_column"], "ClickHouse columns are not checked"
    assert ts["axes"] == {
        "softMin": 0,
        "softMax": None,
        "isLogScale": False,
        "label": "",
        "side": "left",
        "secondary": [
            {
                "id": "lat",
                "label": "",
                "unit": "ms",
                "side": "right",
                "softMin": None,
                "softMax": 1000,
                "isLogScale": False,
                "stack": "none",
                "series": ["B", "C.p99(duration_nano)"],
            },
            {
                "id": "pct",
                "label": "",
                "unit": "",
                "side": "left",
                "softMin": None,
                "softMax": None,
                "isLogScale": True,
                "stack": "none",
                "series": ["F1"],
            },
            {
                "id": "bare",
                "label": "",
                "unit": "",
                "side": "right",
                "softMin": None,
                "softMax": None,
                "isLogScale": False,
                "stack": "none",
                "series": ["C.count()"],
            },
        ],
    }
    assert ts["thresholds"] == [
        {"value": 500, "unit": "", "color": "#F1575F", "label": "p99 SLO", "axisId": "lat"},
        {"value": 1000, "unit": "", "color": "#25E192", "label": "", "axisId": ""},
        {"value": 2000, "unit": "", "color": "#25E192", "label": "", "axisId": ""},
    ]
    assert panels["bar"]["spec"]["plugin"]["spec"]["axes"] == {
        "softMin": None,
        "softMax": None,
        "isLogScale": False,
        "label": "",
        "side": "right",
        "secondary": [],
    }
    assert panels["area"]["spec"]["plugin"]["spec"]["axes"] == {
        "softMin": None,
        "softMax": None,
        "isLogScale": False,
        "label": "",
        "side": "left",
        "secondary": [],
    }


# ─── distribution panel: a full spec echoes, explicit empties stay, {} fills ──

DISTRIBUTION_FULL_SPEC = {
    "visualization": {"timePreference": "last_1_hr", "stack": "percent"},
    "formatting": {"unit": "s", "decimalPrecision": "3"},
    "axes": {"x": {"min": 10, "max": 2000}, "y": {"scale": "log"}},
    "legend": {"position": "right", "mode": "list", "customColors": {"frontend": "#1f77b4"}},
    "chartAppearance": {"percentiles": {"enabled": True, "values": [99.9, 50]}},
}


@pytest.mark.parametrize(
    ("sent_spec", "expected_spec"),
    [
        # Every option set, none at its default: the read echoes the spec as is.
        pytest.param(DISTRIBUTION_FULL_SPEC, DISTRIBUTION_FULL_SPEC, id="full_spec_echoes"),
        # Explicit empties ("" unit, {} colors, [] percentiles, false toggle) come
        # back as sent, never dropped or defaulted.
        pytest.param(
            {
                "formatting": {"unit": ""},
                "axes": {"x": {}},
                "legend": {"customColors": {}},
                "chartAppearance": {"percentiles": {"enabled": False, "values": []}},
            },
            {
                "visualization": {"timePreference": "global_time", "stack": "normal"},
                "formatting": {"unit": "", "decimalPrecision": "2"},
                "axes": {"x": {"min": None, "max": None}, "y": {"scale": "linear"}},
                "legend": {"position": "bottom", "mode": "list", "customColors": {}},
                "chartAppearance": {"percentiles": {"enabled": False, "values": []}},
            },
            id="explicit_empties_stay",
        ),
        # Omitted percentile values read back as the default; the omitted toggle,
        # bounds and colors read back as null.
        pytest.param(
            {},
            {
                "visualization": {"timePreference": "global_time", "stack": "normal"},
                "formatting": {"unit": "", "decimalPrecision": "2"},
                "axes": {"x": {"min": None, "max": None}, "y": {"scale": "linear"}},
                "legend": {"position": "bottom", "mode": "list", "customColors": None},
                "chartAppearance": {"percentiles": {"enabled": None, "values": [50, 90, 99]}},
            },
            id="omitted_fills_defaults",
        ),
    ],
)
def test_dashboard_v2_distribution_panel_round_trips(
    signoz: SigNoz,
    create_user_admin: Operation,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    sent_spec: dict,
    expected_spec: dict,
):
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}

    dashboard = {
        "schemaVersion": "v6",
        "name": f"distribution-{uuid.uuid4().hex[:8]}",
        "tags": [],
        "spec": {
            "variables": [],
            "layouts": [],
            "display": {"name": "Distribution"},
            "links": [],
            "panels": {
                "p": {
                    "kind": "Panel",
                    "spec": {
                        "display": {"name": "p"},
                        "links": [],
                        "plugin": {"kind": "signoz/DistributionPanel", "spec": sent_spec},
                        "queries": [
                            {
                                "kind": "distribution",
                                "spec": {
                                    "plugin": {
                                        "kind": "signoz/BuilderQuery",
                                        "spec": {
                                            "name": "A",
                                            "signal": "metrics",
                                            "aggregations": [{"metricName": "http.server.request.duration", "timeAggregation": "increase", "spaceAggregation": "sum"}],
                                            "groupBy": [{"name": "service.name"}],
                                        },
                                    }
                                },
                            }
                        ],
                    },
                }
            },
        },
    }

    response = requests.post(
        signoz.self.host_configs["8080"].get(BASE_URL),
        json=dashboard,
        headers=headers,
        timeout=5,
    )
    assert response.status_code == HTTPStatus.CREATED, response.text
    dashboard_id = response.json()["data"]["id"]

    try:
        response = requests.get(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
            headers=headers,
            timeout=5,
        )
        assert response.status_code == HTTPStatus.OK, response.text
        panel = response.json()["data"]["spec"]["panels"]["p"]["spec"]
        assert panel["plugin"]["spec"] == expected_spec
        assert panel["queries"][0]["kind"] == "distribution"
    finally:
        requests.delete(
            signoz.self.host_configs["8080"].get(f"{BASE_URL}/{dashboard_id}"),
            headers=headers,
            timeout=5,
        )
