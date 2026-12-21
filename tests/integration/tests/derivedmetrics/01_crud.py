import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest
import requests
from wiremock.resources.mappings import Mapping

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD, add_license
from fixtures.derivedmetrics import (
    DERIVED_METRICS_URL,
    create_derived_metric,
    delete_all_derived_metrics,
    list_derived_metrics,
)
from fixtures.metrics import Metrics
from fixtures.traces import TraceIdGenerator, Traces, TracesKind

CHECKOUT_FILTER = {"expression": "service.name = 'checkout' AND kind_string = 'Server'"}

DURATION_BY_ROUTE = {
    "description": "Duration of checkout server spans, split by route and status code",
    "unit": "ns",
    "signal": "traces",
    "filter": CHECKOUT_FILTER,
    "aggregation": {"kind": "histogram", "spec": {"attribute": "duration_nano"}},
    "labels": ["http.route", "http.status_code"],
}

# The span metrics latency buckets in milliseconds, scaled to nanoseconds.
DEFAULT_NS_BUCKETS = [bound * 1_000_000 for bound in [2, 4, 6, 8, 10, 50, 100, 200, 400, 800, 1000, 1400, 2000, 5000, 10_000, 15_000]]

# Three route and status code combinations: /pay 200, /pay 500 and /cart 200.
CHECKOUT_SPANS = [("/pay", 200), ("/pay", 500), ("/cart", 200), ("/cart", 200)]


def test_setup(
    signoz: types.SigNoz,
    create_user_admin: types.Operation,  # pylint: disable=unused-argument
    make_http_mocks: Callable[[types.TestContainerDocker, list[Mapping]], None],
    get_token: Callable[[str, str], str],
) -> None:
    add_license(signoz, make_http_mocks, get_token)
    delete_all_derived_metrics(signoz, get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD))


def test_create_get_delete(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC)
    insert_traces(
        [
            Traces(
                timestamp=now - timedelta(minutes=index + 1),
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                kind=TracesKind.SPAN_KIND_SERVER,
                resources={"service.name": "checkout"},
                attributes={"http.route": route, "http.status_code": status_code},
            )
            for index, (route, status_code) in enumerate(CHECKOUT_SPANS)
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}
    name = f"signoz.derived.it.checkout.duration_{uuid.uuid4().hex[:8]}"

    response = create_derived_metric(signoz, token, {**DURATION_BY_ROUTE, "name": name})
    assert response.status_code == HTTPStatus.CREATED, response.text
    created = response.json()["data"]
    assert {key: value for key, value in created.items() if key not in ("id", "createdAt", "updatedAt")} == {
        "name": name,
        "description": "Duration of checkout server spans, split by route and status code",
        "unit": "ns",
        "signal": "traces",
        "filter": CHECKOUT_FILTER,
        "aggregation": {"kind": "histogram", "spec": {"attribute": "duration_nano", "buckets": DEFAULT_NS_BUCKETS}},
        "labels": ["http.route", "http.status_code"],
        "createdBy": USER_ADMIN_EMAIL,
        "updatedBy": USER_ADMIN_EMAIL,
        "deletedAt": None,
    }

    response = requests.get(signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{created['id']}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"] == created

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{created['id']}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text

    # A deleted definition is still returned by ID, marked deleted, and is gone from the list.
    response = requests.get(signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{created['id']}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"]["deletedAt"] is not None
    assert [definition["name"] for definition in list_derived_metrics(signoz, token)] == []

    # The name of a deleted definition stays taken.
    response = create_derived_metric(signoz, token, {**DURATION_BY_ROUTE, "name": name})
    assert response.status_code == HTTPStatus.CONFLICT, response.text
    assert response.json()["error"]["message"] == f'a derived metric named "{name}" already exists'


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"name": "orders.duration"}, 'name must start with "signoz.derived."'),
        ({"name": "signoz.derived.Orders"}, 'name after "signoz.derived." must be lowercase letters and digits in segments separated by . or _, starting with a letter'),
        ({"signal": "metrics"}, 'signal must be "traces" or "logs"'),
        ({"aggregation": {"kind": "average", "spec": {}}}, 'aggregation.kind must be one of "count", "sum" or "histogram"'),
        ({"unit": "By"}, "aggregation.spec.buckets is required for a histogram; it may be omitted only when unit is ns, us, ms or s"),
        ({"labels": [f"label.{index}" for index in range(11)]}, "labels takes at most 10 keys, got 11"),
        ({"filter": None}, "filter is required"),
        ({"labels": None}, "labels is required; send [] for none"),
        ({"aggregation": {"kind": "histogram", "spec": {"attribute": "duration_nano", "buckets": []}}}, "aggregation.spec.buckets must not be empty"),
    ],
    ids=["name_without_prefix", "name_with_uppercase", "metrics_signal", "unknown_aggregation", "histogram_without_buckets", "eleven_labels", "null_filter", "null_labels", "empty_buckets"],
)
def test_create_refuses_invalid_definition(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    change: dict,
    message: str,
) -> None:
    response = create_derived_metric(signoz, get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD), {**DURATION_BY_ROUTE, "name": "signoz.derived.it.invalid", **change})

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert response.json()["error"]["message"] == message


def test_create_refuses_name_of_ingested_metric(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    insert_metrics: Callable[[list[Metrics]], None],
) -> None:
    name = f"signoz.derived.it.ingested_{uuid.uuid4().hex[:8]}"
    insert_metrics([Metrics(metric_name=name, labels={"service.name": "checkout"}, timestamp=datetime.now(tz=UTC) - timedelta(minutes=1), value=1.0)])

    response = create_derived_metric(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        {"name": name, "signal": "traces", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": []},
    )

    assert response.status_code == HTTPStatus.CONFLICT, response.text
    assert response.json()["error"]["message"] == f'a metric named "{name}" already exists'


@pytest.mark.parametrize(
    "body",
    [
        {"description": "", "unit": "", "signal": "logs", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": []},
        {"description": "Checkout server span durations", "unit": "ms", "signal": "traces", "filter": CHECKOUT_FILTER, "aggregation": {"kind": "histogram", "spec": {"attribute": "duration_nano", "buckets": [100, 1000, 10_000]}}, "labels": ["http.route"]},
    ],
    ids=["empty_values", "explicit_buckets"],
)
def test_read_returns_request_as_sent(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    body: dict,
) -> None:
    insert_traces(
        [
            Traces(
                timestamp=datetime.now(tz=UTC) - timedelta(minutes=1),
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                kind=TracesKind.SPAN_KIND_SERVER,
                resources={"service.name": "checkout"},
                attributes={"http.route": "/pay", "http.status_code": 200},
            )
        ]
    )
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    request = {**body, "name": f"signoz.derived.it.echo_{uuid.uuid4().hex[:8]}"}

    response = create_derived_metric(signoz, token, request)
    assert response.status_code == HTTPStatus.CREATED, response.text
    response = requests.get(
        signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{response.json()['data']['id']}"),
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )

    assert response.status_code == HTTPStatus.OK, response.text
    assert {key: response.json()["data"][key] for key in request} == request


@pytest.mark.parametrize(
    ("labels", "expected"),
    [
        (["http.route", "http.status_code"], {"combinations": 3, "maxCombinations": 10_000}),
        (["http.route"], {"combinations": 2, "maxCombinations": 10_000}),
        ([], {"combinations": 1, "maxCombinations": 10_000}),
    ],
    ids=["route_and_status_code", "route", "no_labels"],
)
def test_preview_counts_label_combinations(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    labels: list[str],
    expected: dict,
) -> None:
    now = datetime.now(tz=UTC)
    insert_traces(
        [
            Traces(
                timestamp=now - timedelta(minutes=index + 1),
                trace_id=TraceIdGenerator.trace_id(),
                span_id=TraceIdGenerator.span_id(),
                kind=TracesKind.SPAN_KIND_SERVER,
                resources={"service.name": "checkout"},
                attributes={"http.route": route, "http.status_code": status_code},
            )
            for index, (route, status_code) in enumerate(CHECKOUT_SPANS)
        ]
    )

    response = requests.post(
        signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/preview"),
        headers={"Authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"},
        json={"signal": "traces", "filter": CHECKOUT_FILTER, "labels": labels},
        timeout=30,
    )

    assert response.status_code == HTTPStatus.OK, response.text
    assert response.json()["data"] == expected


def test_list_pages_by_name(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    delete_all_derived_metrics(signoz, token)
    run = uuid.uuid4().hex[:8]
    names = [f"signoz.derived.it.list_{run}.{suffix}" for suffix in ("a", "b", "c")]
    for name in reversed(names):
        response = create_derived_metric(signoz, token, {"name": name, "signal": "logs", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": []})
        assert response.status_code == HTTPStatus.CREATED, response.text

    pages = [
        requests.get(
            signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}?sort=name&order=asc&limit=2&offset={offset}"),
            headers={"Authorization": f"Bearer {token}"},
            timeout=5,
        )
        for offset in (0, 2, 4)
    ]

    assert [page.status_code for page in pages] == [HTTPStatus.OK, HTTPStatus.OK, HTTPStatus.OK]
    assert [([definition["name"] for definition in page.json()["data"]["definitions"]], page.json()["data"]["total"]) for page in pages] == [
        (names[:2], 3),
        (names[2:], 3),
        ([], 3),
    ]


def test_list_carries_latest_version(
    signoz: types.SigNoz,
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    headers = {"Authorization": f"Bearer {token}"}
    list_url = signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}?limit=1")
    before = requests.get(list_url, headers=headers, timeout=5).json()["data"]["deployment"]

    response = create_derived_metric(signoz, token, {"name": f"signoz.derived.it.deployment_{uuid.uuid4().hex[:8]}", "signal": "logs", "filter": {"expression": ""}, "aggregation": {"kind": "count", "spec": {}}, "labels": []})
    assert response.status_code == HTTPStatus.CREATED, response.text
    after_create = requests.get(list_url, headers=headers, timeout=5).json()["data"]["deployment"]

    response = requests.delete(signoz.self.host_configs["8080"].get(f"{DERIVED_METRICS_URL}/{response.json()['data']['id']}"), headers=headers, timeout=5)
    assert response.status_code == HTTPStatus.NO_CONTENT, response.text
    after_delete = requests.get(list_url, headers=headers, timeout=5).json()["data"]["deployment"]

    # Every create and delete makes a version. No collector connects over OpAMP in this suite, so none leaves pending.
    version = before["version"] if before else 0
    assert [after_create, after_delete] == [
        {"version": version + 1, "status": "pending", "message": ""},
        {"version": version + 2, "status": "pending", "message": ""},
    ]
