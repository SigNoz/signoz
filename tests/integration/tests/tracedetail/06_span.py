from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest
import requests

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.querier import get_attribute_backend_now
from fixtures.traces import TraceIdGenerator, Traces, TracesEvent, TracesKind, TracesLink, TracesRefType, TracesStatusCode


@pytest.mark.parametrize("attribute_backend", ["map", "json"])
def test_get_trace_span(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    attribute_backend: str,
) -> None:
    """Attributes are written to one layout only, so a read from the wrong column loses them."""
    now = get_attribute_backend_now(signoz, attribute_backend).replace(second=0, microsecond=0)
    write_mode = "json_only" if attribute_backend == "json" else "legacy_only"
    trace_id = TraceIdGenerator.trace_id()
    other_trace_id = TraceIdGenerator.trace_id()
    resources = {"service.name": f"td-span-{attribute_backend}", "k8s.pod.name": "orders-0"}
    root_id, target_id, plain_id, orphan_id, gone_id = (TraceIdGenerator.span_id() for _ in range(5))
    long_statement = "SELECT * FROM orders WHERE id IN (" + ", ".join(str(i) for i in range(2000)) + ")"
    start = now - timedelta(seconds=10)

    def span(span_id: str, parent_id: str, name: str, offset_ms: int, duration_ms: int, **kwargs) -> Traces:
        return Traces(timestamp=start + timedelta(milliseconds=offset_ms), duration=timedelta(milliseconds=duration_ms), trace_id=trace_id, span_id=span_id, parent_span_id=parent_id, name=name, resources=resources, attribute_write_mode=write_mode, **kwargs)

    # POST /orders          root, error, attribute http.route
    # ├─ query_orders       error "deadlock detected", 4 attributes (one is 12 KB), a scope, 1 event, a link to another trace
    # └─ fetch_page         no attributes, no events
    #
    # flush_metrics         its parent was never received; status 404
    insert_traces(
        [
            span(root_id, "", "POST /orders", 0, 2000, kind=TracesKind.SPAN_KIND_SERVER, status_code=TracesStatusCode.STATUS_CODE_ERROR, attributes={"http.route": "/orders"}),
            span(
                target_id,
                root_id,
                "query_orders",
                30,
                1000,
                kind=TracesKind.SPAN_KIND_CLIENT,
                status_code=TracesStatusCode.STATUS_CODE_ERROR,
                status_message="deadlock detected",
                attributes={"db.system": "postgresql", "db.name": "orders", "db.statement": long_statement, "db.rows": 42},
                scope={"name": "orders-db", "version": "1.2.0"},
                events=[TracesEvent("retry", start, {"attempt": "2"})],
                links=[TracesLink(trace_id=other_trace_id, span_id="bbbbbbbbbbbbbbbb", ref_type=TracesRefType.REF_TYPE_FOLLOWS_FROM)],
            ),
            span(plain_id, root_id, "fetch_page", 1100, 8),
            span(orphan_id, gone_id, "flush_metrics", 1500, 100, attributes={"http.response.status_code": 404}),
        ]
    )

    spans_url = signoz.self.host_configs["8080"].get(f"/api/v1/traces/{trace_id}/spans")
    headers = {"authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"}
    response = requests.get(f"{spans_url}/{target_id}", headers=headers, timeout=10)
    assert response.status_code == HTTPStatus.OK, response.text

    # the response is the span itself: everything it stores, with no value cut
    assert response.json()["data"] == {
        "span_id": target_id,
        "trace_id": trace_id,
        "parent_span_id": root_id,
        "name": "query_orders",
        "kind_string": "Client",
        "time_unix": int(start.timestamp()) * 1_000 + 30,
        "duration_nano": 1_000_000_000,
        "has_error": True,
        "status_code_string": "STATUS_CODE_ERROR",
        "status_message": "deadlock detected",
        "response_status_code": "",
        "db_name": "orders",
        "scope": {"name": "orders-db", "version": "1.2.0"},
        "resource": resources,
        "attributes": {"db.system": "postgresql", "db.name": "orders", "db.statement": long_statement, "db.rows": 42},
        "events": [{"name": "retry", "timeUnixNano": int(start.timestamp()) * 1_000_000_000, "attributeMap": {"attempt": "2"}}],
        "references": [{"traceId": trace_id, "spanId": root_id, "refType": "CHILD_OF"}, {"traceId": other_trace_id, "spanId": "bbbbbbbbbbbbbbbb", "refType": "FOLLOWS_FROM"}],
    }

    root = requests.get(f"{spans_url}/{root_id}", headers=headers, timeout=10).json()["data"]
    assert root["parent_span_id"] == ""
    assert root["kind_string"] == "Server"
    assert root["attributes"] == {"http.route": "/orders"}

    # a span that stores no attributes and no events returns them empty, not null
    plain = requests.get(f"{spans_url}/{plain_id}", headers=headers, timeout=10).json()["data"]
    assert plain["attributes"] == {}
    assert plain["events"] == []
    assert plain["resource"] == resources
    assert "db_name" not in plain
    assert "scope" not in plain

    # a span whose parent was never received keeps the parent's id
    orphan = requests.get(f"{spans_url}/{orphan_id}", headers=headers, timeout=10).json()["data"]
    assert orphan["parent_span_id"] == gone_id
    assert orphan["response_status_code"] == "404"
    assert orphan["has_error"] is False

    unknown_span = requests.get(f"{spans_url}/{TraceIdGenerator.span_id()}", headers=headers, timeout=10)
    assert unknown_span.status_code == HTTPStatus.NOT_FOUND, unknown_span.text

    unknown_trace = requests.get(signoz.self.host_configs["8080"].get(f"/api/v1/traces/{TraceIdGenerator.trace_id()}/spans/{target_id}"), headers=headers, timeout=10)
    assert unknown_trace.status_code == HTTPStatus.NOT_FOUND, unknown_trace.text


def test_span_is_the_same_in_thread_and_waterfall(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """The thread and the waterfall each read the span with their own query; a column one of them leaves out shows here."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    start = now - timedelta(seconds=10)
    trace_id = TraceIdGenerator.trace_id()
    other_trace_id = TraceIdGenerator.trace_id()
    root_id, llm_id = TraceIdGenerator.span_id(), TraceIdGenerator.span_id()
    resources = {"service.name": "td-span-routes", "k8s.pod.name": "chat-0"}
    scope = {"name": "openai-instrumentation", "version": "0.4.1"}

    insert_traces(
        [
            Traces(timestamp=start, duration=timedelta(seconds=2), trace_id=trace_id, span_id=root_id, name="POST /chat", kind=TracesKind.SPAN_KIND_SERVER, resources=resources),
            Traces(
                timestamp=start + timedelta(milliseconds=40),
                duration=timedelta(milliseconds=700),
                trace_id=trace_id,
                span_id=llm_id,
                parent_span_id=root_id,
                name="chat gpt-4o",
                kind=TracesKind.SPAN_KIND_CLIENT,
                status_code=TracesStatusCode.STATUS_CODE_ERROR,
                status_message="rate limited",
                resources=resources,
                attributes={
                    "gen_ai.request.model": "gpt-4o",
                    "gen_ai.input.messages": "hello",
                    "http.request.method": "POST",
                    "url.full": "https://api.openai.com/v1/chat/completions",
                    "server.address": "api.openai.com",
                    "http.response.status_code": 429,
                    "db.namespace": "prompts",
                    "db.operation.name": "lookup",
                },
                scope=scope,
                trace_state="vendor=1",
                events=[TracesEvent("retry", start, {"attempt": "2"})],
                links=[TracesLink(trace_id=other_trace_id, span_id="cccccccccccccccc", ref_type=TracesRefType.REF_TYPE_FOLLOWS_FROM)],
            ),
        ]
    )

    headers = {"authorization": f"Bearer {get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)}"}
    trace_url = signoz.self.host_configs["8080"].get(f"/api/v1/traces/{trace_id}")
    span = requests.get(f"{trace_url}/spans/{llm_id}", headers=headers, timeout=10).json()["data"]

    # the span carries every optional key, so none can go missing on another route unnoticed
    assert {key: span[key] for key in ("response_status_code", "http_method", "http_url", "http_host", "external_http_method", "external_http_url", "db_name", "db_operation", "trace_state", "scope")} == {
        "response_status_code": "429",
        "http_method": "POST",
        "http_url": "https://api.openai.com/v1/chat/completions",
        "http_host": "api.openai.com",
        "external_http_method": "POST",
        "external_http_url": "api.openai.com",
        "db_name": "prompts",
        "db_operation": "lookup",
        "trace_state": "vendor=1",
        "scope": scope,
    }
    assert span["resource"] == resources
    assert len(span["events"]) == 1 and len(span["references"]) == 2

    thread = requests.get(f"{trace_url}/thread", headers=headers, timeout=10).json()["data"]
    assert [item["span_id"] for item in thread["spans"]] == [llm_id]
    assert {key: value for key, value in thread["spans"][0].items() if key in span} == span

    waterfall = requests.post(signoz.self.host_configs["8080"].get(f"/api/v4/traces/{trace_id}/waterfall"), json={"selectedSpanId": "", "uncollapsedSpans": []}, headers=headers, timeout=10).json()["data"]
    assert [item["span_id"] for item in waterfall["spans"]] == [root_id, llm_id]
    assert {key: value for key, value in waterfall["spans"][1].items() if key in span} == span
