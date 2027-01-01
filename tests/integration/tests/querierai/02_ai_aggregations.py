from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from http import HTTPStatus

import pytest

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.querier import (
    Aggregation,
    BuilderQuery,
    OrderBy,
    RequestType,
    TelemetryFieldKey,
    get_all_series,
    get_rows,
    get_scalar_columns,
    get_scalar_table_data,
    get_series_values,
    make_query_request,
)
from fixtures.querierai import ai_aggregation_query, ai_trace, ai_trace_mixed_spans, ai_trace_split_services, query_window, scalar_value, tool_only_trace
from fixtures.traces import TraceIdGenerator, Traces, TracesKind, TracesStatusCode


def test_ai_scalar_trace_level_aggregations(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """Scalars over per-trace values, and the bare-key span domain through the same request type."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-scalar"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100) + ai_trace(now=now, service=service, in_tokens=30, out_tokens=300))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    def value(expression: str) -> float:
        return scalar_value(signoz, token, start_ms, end_ms, service, expression)

    assert value("avg(trace.output_tokens)") == pytest.approx(200)
    assert value("count(trace.trace_id)") == 2
    assert value("max(trace.total_tokens)") == pytest.approx(330)
    assert value("p50(trace.output_tokens)") == pytest.approx(200)  # AggreFuncMap -> quantile(0.50)
    # arithmetic between functions
    assert value("sum(trace.output_tokens)/count(trace.trace_id)") == pytest.approx(200)
    assert value("count()") == 2  # the two LLM spans; roots are not gen_ai
    assert value("sum(gen_ai.usage.output_tokens)") == pytest.approx(400)

    # multiple trace-level aggregations in one query -> one column per aggregation
    multi = BuilderQuery(
        signal="traces",
        query_type="builder_ai_query",
        name="A",
        filter_expression=f"service.name = '{service}'",
        aggregations=[Aggregation(expression="avg(trace.output_tokens)"), Aggregation(expression="count(trace.trace_id)")],
    )
    resp = make_query_request(signoz, token, start_ms, end_ms, [multi.to_dict()], request_type=RequestType.SCALAR)
    assert resp.status_code == HTTPStatus.OK, resp.text
    data = get_scalar_table_data(resp.json())
    assert len(data) == 1 and [float(v) for v in data[0]] == [pytest.approx(200), 2], data


def test_ai_scalar_trace_level_filter_qualifies_traces(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """A trace-level condition qualifies whole traces before aggregation, on both domains."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-qualify"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100) + ai_trace(now=now, service=service, in_tokens=30, out_tokens=300))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    for expression in (
        "sum(trace.output_tokens)",  # native trace-domain path
        "sum(gen_ai.usage.output_tokens)",  # delegated span-domain path (__trace_scope)
    ):
        got = scalar_value(signoz, token, start_ms, end_ms, service, expression, filter_extra="trace.output_tokens > 100")
        assert got == pytest.approx(300), expression

    # the qualification also constrains delegated (span-domain) time series
    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [
            ai_aggregation_query(
                service,
                "sum(gen_ai.usage.output_tokens)",
                filter_extra="trace.output_tokens > 100",
                step_interval=60,
            )
        ],
        request_type=RequestType.TIME_SERIES,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    assert [v["value"] for v in get_series_values(resp.json(), "A")] == [pytest.approx(300)]


def test_ai_scalar_span_filter_selects_traces(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """A span-level condition selects traces as the trace list does; trace.* then covers
    every gen_ai span of each selected trace, not only the spans the condition matched."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-span-select"
    insert_traces(ai_trace_mixed_spans(now=now, service=service, user="alice") + ai_trace_mixed_spans(now=now, service=service, user="bob") + tool_only_trace(now=now, service=service))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    # the tool and agent spans carry no LLM call or tokens; their traces do
    assert scalar_value(signoz, token, start_ms, end_ms, service, "sum(trace.llm_call_count)", filter_extra="gen_ai.tool.name = 'get_weather'") == 2
    assert scalar_value(signoz, token, start_ms, end_ms, service, "sum(trace.input_tokens)", filter_extra="gen_ai.agent.name = 'chat-agent'") == pytest.approx(200)
    # a non-gen_ai span (the root) selects its trace too
    assert scalar_value(signoz, token, start_ms, end_ms, service, "count(trace.trace_id)", filter_extra="name = 'POST /api/chat'") == 3
    # a trace-level condition narrows the selection: the tool-only trace has no LLM call
    assert scalar_value(signoz, token, start_ms, end_ms, service, "count(trace.trace_id)", filter_extra="gen_ai.tool.name = 'get_weather' AND trace.llm_call_count > 0") == 2
    # span-level aggregations still count the spans the condition matches
    assert scalar_value(signoz, token, start_ms, end_ms, service, "count()", filter_extra="gen_ai.tool.name = 'get_weather'") == 3

    for filter_extra in ("gen_ai.tool.name = 'get_weather'", "name = 'POST /api/chat'", "gen_ai.user.id = 'alice'"):
        trace_list = BuilderQuery(
            signal="traces",
            query_type="builder_ai_query",
            name="A",
            filter_expression=f"service.name = '{service}' AND {filter_extra}",
            limit=10,
        )
        resp = make_query_request(signoz, token, start_ms, end_ms, [trace_list.to_dict()], request_type="trace")
        assert resp.status_code == HTTPStatus.OK, resp.text
        rows = [row["data"] for row in resp.json()["data"]["data"]["results"][0]["rows"]]
        assert scalar_value(signoz, token, start_ms, end_ms, service, "count(trace.trace_id)", filter_extra=filter_extra) == len(rows), filter_extra
        assert scalar_value(signoz, token, start_ms, end_ms, service, "sum(trace.tool_call_count)", filter_extra=filter_extra) == sum(row["tool_call_count"] for row in rows), filter_extra


def test_ai_span_filter_selects_traces_grouped_and_timeseries(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """Grouped and time-series aggregations select traces by a span condition too: the
    tool span selects the trace, its LLM span carries the model and the tokens."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-span-select-grouped"
    insert_traces(ai_trace_mixed_spans(now=now, service=service, user="alice") + ai_trace_mixed_spans(now=now, service=service, user="bob") + ai_trace(now=now, service=service, in_tokens=10, out_tokens=50, model="gpt-4o"))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)
    tool_filter = "gen_ai.tool.name = 'get_weather'"
    by_model = [TelemetryFieldKey(name="gen_ai.request.model")]

    resp = make_query_request(signoz, token, start_ms, end_ms, [ai_aggregation_query(service, "sum(trace.input_tokens)", filter_extra=tool_filter, group_by=by_model)], request_type=RequestType.SCALAR)
    assert resp.status_code == HTTPStatus.OK, resp.text
    tokens = {row[0]: row[-1] for row in get_scalar_table_data(resp.json())}
    assert tokens["gpt-4o-mini"] == pytest.approx(200), tokens
    assert "gpt-4o" not in tokens, tokens  # its trace has no tool span

    # without a limit, and with one (the ranking scan selects the same traces)
    for limit in (None, 1):
        resp = make_query_request(
            signoz,
            token,
            start_ms,
            end_ms,
            [ai_aggregation_query(service, "sum(trace.input_tokens)", filter_extra=tool_filter, group_by=by_model, limit=limit, step_interval=60)],
            request_type=RequestType.TIME_SERIES,
        )
        assert resp.status_code == HTTPStatus.OK, resp.text
        series = {s["labels"][0]["value"]: [v["value"] for v in s["values"]] for s in get_all_series(resp.json(), "A")}
        assert series.get("gpt-4o-mini") == [pytest.approx(200)], (limit, series)
        assert "gpt-4o" not in series, (limit, series)


def test_ai_scalar_span_filter_reads_gen_ai_values_only(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """A non-gen_ai span the filter matches selects its trace but adds none of its own
    tokens, in the single-scan (ungrouped) and the select-first (grouped) query alike."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-span-select-values"
    trace = ai_trace(now=now, service=service, in_tokens=100, out_tokens=20)
    proxy = Traces(
        timestamp=now - timedelta(seconds=3),
        duration=timedelta(seconds=0.5),
        trace_id=trace[0].trace_id,
        span_id=TraceIdGenerator.span_id(),
        parent_span_id=trace[0].span_id,
        name=f"llm-proxy-{trace[0].trace_id}",
        kind=TracesKind.SPAN_KIND_CLIENT,
        status_code=TracesStatusCode.STATUS_CODE_OK,
        resources={"service.name": service},
        attributes={"gen_ai.usage.input_tokens": 999, "signoz.gen_ai.usage.tokens.cost": 9.99},  # no AI marker
    )
    insert_traces([*trace, proxy])

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    # Only the proxy matches the span predicate. Its 999 tokens must affect
    # neither trace selection nor the displayed totals on the trace list.
    span_filter = f"name = '{proxy.name}'"
    mixed_filter = f"{span_filter} AND trace.input_tokens < 500"
    for expression in (span_filter, mixed_filter):
        trace_query = BuilderQuery(signal="traces", query_type="builder_ai_query", filter_expression=expression, limit=10)
        resp = make_query_request(signoz, token, start_ms, end_ms, [trace_query.to_dict()], request_type="trace")
        assert resp.status_code == HTTPStatus.OK, resp.text
        rows = [row["data"] for row in resp.json()["data"]["data"]["results"][0]["rows"]]
        assert len(rows) == 1, (expression, rows)
        assert rows[0]["input_tokens"] == 100
        assert rows[0]["total_tokens"] == 120
        assert rows[0]["estimated_total_cost"] == pytest.approx(0.1)
        assert rows[0]["span_count"] == 3

    # Omit the resource condition so the ungrouped scalar uses a single scan.
    query = BuilderQuery(
        signal="traces",
        query_type="builder_ai_query",
        name="A",
        filter_expression=mixed_filter,
        aggregations=[Aggregation(expression="count(trace.trace_id)"), Aggregation(expression="sum(trace.input_tokens)"), Aggregation(expression="sum(trace.estimated_total_cost)")],
    )
    resp = make_query_request(signoz, token, start_ms, end_ms, [query.to_dict()], request_type=RequestType.SCALAR)
    assert resp.status_code == HTTPStatus.OK, resp.text
    assert get_scalar_table_data(resp.json()) == [[1, pytest.approx(100), pytest.approx(0.1)]]

    assert scalar_value(signoz, token, start_ms, end_ms, service, "sum(trace.input_tokens)", filter_extra=span_filter) == pytest.approx(100)

    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [ai_aggregation_query(service, "sum(trace.input_tokens)", filter_extra=span_filter, group_by=[TelemetryFieldKey(name="gen_ai.request.model")])],
        request_type=RequestType.SCALAR,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    assert {row[0]: row[-1] for row in get_scalar_table_data(resp.json())} == {"gpt-4o-mini": pytest.approx(100)}


def test_ai_scalar_resource_filter_selects_traces_across_services(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """A resource condition selects traces; trace.* then covers their gen_ai spans in
    every service, as when LLM calls go through a gateway service."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    agent_service, llm_service = "ai-it-agg-split-agent", "ai-it-agg-split-gateway"
    insert_traces(ai_trace_split_services(now=now, agent_service=agent_service, llm_service=llm_service))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    def rows(service: str, expression: str, group_by: list[TelemetryFieldKey] | None = None) -> list[list]:
        query = BuilderQuery(
            signal="traces",
            query_type="builder_ai_query",
            name="A",
            filter_expression=f"service.name = '{service}'",
            aggregations=[Aggregation(expression=expression)],
            group_by=group_by,
        )
        resp = make_query_request(signoz, token, start_ms, end_ms, [query.to_dict()], request_type=RequestType.SCALAR)
        assert resp.status_code == HTTPStatus.OK, resp.text
        return get_scalar_table_data(resp.json())

    # the agent's service selects the trace; its LLM calls and tokens live in the gateway
    assert rows(agent_service, "sum(trace.input_tokens)") == [[pytest.approx(200)]]
    assert rows(agent_service, "sum(trace.llm_call_count)") == [[2]]
    # the gateway's service selects the same trace, with the agent's tool call
    assert rows(llm_service, "sum(trace.tool_call_count)") == [[1]]
    # grouping by service still attributes the tokens to the service that spent them
    by_service = {row[0]: row[-1] for row in rows(agent_service, "sum(trace.input_tokens)", group_by=[TelemetryFieldKey(name="service.name")])}
    assert by_service[llm_service] == pytest.approx(200), by_service


def test_ai_trace_threshold_across_services(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    agent = "ai-it-threshold-agent"
    insert_traces(ai_trace_split_services(now=now, agent_service=agent, llm_service="ai-it-threshold-gateway"))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    # The agent has no tokens. Its two gateway calls use 120 tokens each.
    for condition, expected_tokens in [
        ("trace.total_tokens > 100", [240]),
        ("trace.total_tokens < 100", []),
        ("name = 'POST /api/chat' AND trace.llm_call_count = 2", [240]),
        ("name = 'chat gpt-4o-mini' AND trace.total_tokens > 100", []),
    ]:
        query = BuilderQuery(signal="traces", query_type="builder_ai_query", filter_expression=f"service.name = '{agent}' AND {condition}")
        response = make_query_request(signoz, token, start_ms, end_ms, [query.to_dict()], request_type="trace")
        assert response.status_code == HTTPStatus.OK, response.text
        assert [row["data"]["total_tokens"] for row in get_rows(response)] == expected_tokens, condition

        agg = ai_aggregation_query(agent, "count()", filter_extra=condition)
        agg["spec"]["aggregateOver"] = "traces"
        agg["spec"]["aggregations"].append({"expression": "sum(trace.total_tokens)"})
        response = make_query_request(signoz, token, start_ms, end_ms, [agg], request_type=RequestType.SCALAR)
        assert response.status_code == HTTPStatus.OK, response.text
        assert get_scalar_table_data(response.json()) == [[len(expected_tokens), sum(expected_tokens)]], condition

    # The same threshold qualifies the trace, but only the agent and tool spans match the service.
    assert scalar_value(signoz, token, start_ms, end_ms, agent, "count()", filter_extra="trace.total_tokens > 100") == 2
    spans = BuilderQuery(signal="traces", query_type="builder_ai_query", filter_expression=f"service.name = '{agent}' AND trace.total_tokens > 100")
    response = make_query_request(signoz, token, start_ms, end_ms, [spans.to_dict()], request_type=RequestType.RAW)
    assert response.status_code == HTTPStatus.OK, response.text
    assert sorted(row["data"]["name"] for row in get_rows(response)) == ["agent.step", "execute_tool"]

    query = ai_aggregation_query(agent, "sum(trace.total_tokens)", filter_extra="trace.total_tokens > 100", step_interval=60)
    response = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.TIME_SERIES)
    assert response.status_code == HTTPStatus.OK, response.text
    assert [v["value"] for v in get_series_values(response.json(), "A")] == [240], response.text


def test_ai_scalar_group_by_model(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """Trace-level aggregation grouped by a span attribute."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-groupby"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100, model="gpt-4o") + ai_trace(now=now, service=service, in_tokens=10, out_tokens=300, model="gpt-4o") + ai_trace(now=now, service=service, in_tokens=10, out_tokens=50, model="gpt-4o-mini"))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [ai_aggregation_query(service, "avg(trace.output_tokens)", group_by=[TelemetryFieldKey(name="gen_ai.request.model")])],
        request_type=RequestType.SCALAR,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    data = get_scalar_table_data(resp.json())
    by_model = {row[0]: float(row[-1]) for row in data}
    assert by_model == {"gpt-4o": pytest.approx(200), "gpt-4o-mini": pytest.approx(50)}, data


def test_ai_scalar_group_by_intrinsic_span_column(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """Grouping by an intrinsic must not alias the group column to the span column it reads
    (`toString(name) AS name` is a cyclic alias ClickHouse rejects)."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-groupby-intrinsic"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100) + ai_trace(now=now, service=service, in_tokens=10, out_tokens=300) + tool_only_trace(now=now, service=service))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [
            ai_aggregation_query(
                service,
                "count(trace.trace_id)",
                group_by=[TelemetryFieldKey(name="name")],
                order=[OrderBy(key=TelemetryFieldKey(name="name"), direction="asc")],
            )
        ],
        request_type=RequestType.SCALAR,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    columns = get_scalar_columns(resp.json())
    assert columns[0]["name"] == "name", columns
    data = get_scalar_table_data(resp.json())
    # the root spans are gated out, so each trace groups under its gen_ai span name
    assert [(row[0], int(row[-1])) for row in data] == [("chat gpt-4o-mini", 2), ("execute_tool", 1)], data


def test_ai_timeseries_trace_level_aggregation(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-ts"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100) + ai_trace(now=now, service=service, in_tokens=30, out_tokens=300))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    # all spans fall in one step bucket
    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [ai_aggregation_query(service, "avg(trace.output_tokens)", step_interval=60)],
        request_type=RequestType.TIME_SERIES,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    assert [v["value"] for v in get_series_values(resp.json(), "A")] == [pytest.approx(200)]


def test_ai_timeseries_top_n_groups(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """A grouped, limited time series ranks groups on whole-window per-trace values in
    the requested order."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-topn"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=300, model="gpt-4o") + ai_trace(now=now, service=service, in_tokens=10, out_tokens=100, model="gpt-4o") + ai_trace(now=now, service=service, in_tokens=10, out_tokens=50, model="gpt-4o-mini"))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    def top_series(order: list[OrderBy] | None) -> dict:
        resp = make_query_request(
            signoz,
            token,
            start_ms,
            end_ms,
            [
                ai_aggregation_query(
                    service,
                    "sum(trace.output_tokens)",
                    group_by=[TelemetryFieldKey(name="gen_ai.request.model")],
                    alias="total_out",
                    order=order,
                    limit=1,
                    step_interval=60,
                )
            ],
            request_type=RequestType.TIME_SERIES,
        )
        assert resp.status_code == HTTPStatus.OK, resp.text
        series = get_all_series(resp.json(), "A")
        assert len(series) == 1, f"limit=1 must keep exactly one group, got {len(series)} series"
        return series[0]

    top = top_series(None)  # default ranking: first aggregation desc
    assert top["labels"][0]["value"] == "gpt-4o", top["labels"]
    assert [v["value"] for v in top["values"]] == [pytest.approx(400)]

    bottom = top_series([OrderBy(key=TelemetryFieldKey(name="total_out"), direction="asc")])
    assert bottom["labels"][0]["value"] == "gpt-4o-mini", bottom["labels"]
    assert [v["value"] for v in bottom["values"]] == [pytest.approx(50)]


def test_ai_timeseries_top_model_skips_missing_group(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-top-model"
    # All three traces have tool spans without a model. Two also have an LLM call.
    insert_traces(ai_trace_mixed_spans(now=now, service=service, user="alice") + ai_trace_mixed_spans(now=now, service=service, user="bob") + tool_only_trace(now=now, service=service))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    query = ai_aggregation_query(service, "count()", filter_extra="name = 'POST /api/chat'", group_by=[TelemetryFieldKey(name="gen_ai.request.model")], limit=1, step_interval=60)
    query["spec"]["aggregateOver"] = "traces"
    response = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.TIME_SERIES)
    assert response.status_code == HTTPStatus.OK, response.text
    series = get_all_series(response.json(), "A")
    assert len(series) == 1, series
    assert series[0]["labels"][0]["value"] == "gpt-4o-mini", series
    assert [v["value"] for v in series[0]["values"]] == [2], series


@pytest.mark.parametrize("order_key", ["__result_0", "__result"], ids=["result_column", "bare_result"])
def test_ai_timeseries_top_n_groups_ordered_by_result_column(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    order_key: str,
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-topn-result-column"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=300, model="gpt-4o") + ai_trace(now=now, service=service, in_tokens=10, out_tokens=50, model="gpt-4o-mini") + ai_trace(now=now, service=service, in_tokens=10, out_tokens=500, model="gpt-4.1"))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)
    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [
            ai_aggregation_query(
                service,
                "sum(trace.output_tokens)",
                group_by=[TelemetryFieldKey(name="gen_ai.request.model")],
                order=[OrderBy(key=TelemetryFieldKey(name=order_key), direction="asc")],
                limit=2,
                step_interval=60,
            )
        ],
        request_type=RequestType.TIME_SERIES,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    series = get_all_series(resp.json(), "A")
    assert [item["labels"][0]["value"] for item in series] == ["gpt-4o-mini", "gpt-4o"]
    assert [item["values"][0]["value"] for item in series] == pytest.approx([50, 300])


def test_ai_scalar_group_order_limit(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """Scalar limit is a plain top-N over the grouped rows."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-scalar-limit"
    insert_traces(
        ai_trace(now=now, service=service, in_tokens=10, out_tokens=300, model="gpt-4o")
        + ai_trace(now=now, service=service, in_tokens=10, out_tokens=100, model="gpt-4o")
        + ai_trace(now=now, service=service, in_tokens=10, out_tokens=50, model="gpt-4o-mini")
        + ai_trace(now=now, service=service, in_tokens=10, out_tokens=10, model="gpt-4")
    )

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [
            ai_aggregation_query(
                service,
                "sum(trace.output_tokens)",
                group_by=[TelemetryFieldKey(name="gen_ai.request.model")],
                alias="total_out",
                order=[OrderBy(key=TelemetryFieldKey(name="total_out"), direction="desc")],
                limit=2,
            )
        ],
        request_type=RequestType.SCALAR,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    data = get_scalar_table_data(resp.json())
    assert [(row[0], float(row[-1])) for row in data] == [("gpt-4o", pytest.approx(400)), ("gpt-4o-mini", pytest.approx(50))], data


@pytest.mark.parametrize("span_filter", ["", "name = 'POST /api/chat'"], ids=["unfiltered", "span_filter"])
def test_ai_timeseries_span_time_bucketing(
    span_filter: str,
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """Per-trace values are clipped per (bucket, trace), so a trace spanning two buckets
    contributes each call's tokens to its own bucket, not the total to both."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-buckets"

    trace_id = TraceIdGenerator.trace_id()
    root_id = TraceIdGenerator.span_id()
    resources = {"service.name": service}

    def llm(offset_s: float, out_tokens: int) -> Traces:
        return Traces(
            timestamp=now - timedelta(seconds=offset_s),
            duration=timedelta(seconds=1),
            trace_id=trace_id,
            span_id=TraceIdGenerator.span_id(),
            parent_span_id=root_id,
            name="chat",
            kind=TracesKind.SPAN_KIND_CLIENT,
            status_code=TracesStatusCode.STATUS_CODE_OK,
            resources=resources,
            attributes={"gen_ai.request.model": "gpt-4o-mini", "gen_ai.usage.output_tokens": out_tokens},
        )

    root = Traces(
        timestamp=now - timedelta(seconds=130),
        duration=timedelta(seconds=130),
        trace_id=trace_id,
        span_id=root_id,
        parent_span_id="",
        name="POST /api/chat",
        kind=TracesKind.SPAN_KIND_SERVER,
        status_code=TracesStatusCode.STATUS_CODE_OK,
        resources=resources,
        attributes={"http.request.method": "POST"},
    )
    # two LLM calls two minutes apart
    insert_traces([root, llm(124, 100), llm(4, 300)])

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [ai_aggregation_query(service, "avg(trace.output_tokens)", filter_extra=span_filter, step_interval=60)],
        request_type=RequestType.TIME_SERIES,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text

    series = get_all_series(resp.json(), "A")
    assert len(series) == 1, series
    assert sorted(v["value"] for v in series[0]["values"]) == [pytest.approx(100), pytest.approx(300)], series


def test_ai_scalar_variables_in_trace_level_filter(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """Variables resolve inside trace-level conditions with span-filter semantics."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-vars"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100) + ai_trace(now=now, service=service, in_tokens=30, out_tokens=300))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)
    query = ai_aggregation_query(service, "sum(trace.output_tokens)", filter_extra="trace.output_tokens > $threshold")

    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [query],
        request_type=RequestType.SCALAR,
        variables={"threshold": {"type": "text", "value": 100}},
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    data = get_scalar_table_data(resp.json())
    assert len(data) == 1 and float(data[0][-1]) == pytest.approx(300), data

    # an unresolvable $var is a 400 today via aggregate validation
    resp = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.SCALAR)
    assert resp.status_code == HTTPStatus.BAD_REQUEST, resp.text
    # quotes in the message are JSON-escaped, so match the halves separately
    assert "$threshold" in resp.text and "cannot be used in a trace-level filter" in resp.text, resp.text

    # a dynamic variable resolved to __all__ drops the condition (both traces count)
    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [query],
        request_type=RequestType.SCALAR,
        variables={"threshold": {"type": "dynamic", "value": "__all__"}},
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    data = get_scalar_table_data(resp.json())
    assert len(data) == 1 and float(data[0][-1]) == pytest.approx(400), data


def test_ai_scalar_tool_only_trace_null_semantics(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """A tool-only trace (in the gate, no LLM span) follows plain SQL NULL semantics."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-toolonly"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100) + tool_only_trace(now=now, service=service))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    def value(expression: str, filter_extra: str = "") -> float:
        return scalar_value(signoz, token, start_ms, end_ms, service, expression, filter_extra)

    assert value("count(trace.trace_id)") == 2, "tool-only trace is an AI trace and must be counted"
    assert value("avg(trace.output_tokens)") == pytest.approx(100), "NULL tokens are skipped by avg"
    assert value("avg(trace.tool_call_count)") == pytest.approx(0.5), "tool-only trace feeds tool aggregates (1 and 0 calls)"
    assert value("count()") == 2, "span-level count sees the LLM and the tool span"

    # filtering on LLM activity is explicit, not implicit
    assert value("count(trace.trace_id)", filter_extra="trace.llm_call_count > 0") == 1


def test_ai_scalar_filter_grammar_predicates(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """A countIf predicate only the filter grammar reads counts the gen_ai spans it matches."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-filter-grammar"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100) + tool_only_trace(now=now, service=service))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    def value(expression: str) -> float:
        return scalar_value(signoz, token, start_ms, end_ms, service, expression)

    assert value("countIf(gen_ai.request.model EXISTS)") == 1, "only the LLM span carries a model"
    assert value("countIf(gen_ai.request.model NOT EXISTS)") == 1, "the tool span carries no model"
    assert value("countIf(name CONTAINS 'tool')") == 1, "only the tool span is named execute_tool"


def test_ai_scalar_having_on_aggregation(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    """The outer having filters aggregation results per group (by alias)."""
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-having"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=300, model="gpt-4o") + ai_trace(now=now, service=service, in_tokens=10, out_tokens=50, model="gpt-4o-mini"))

    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    resp = make_query_request(
        signoz,
        token,
        start_ms,
        end_ms,
        [
            ai_aggregation_query(
                service,
                "avg(trace.output_tokens)",
                group_by=[TelemetryFieldKey(name="gen_ai.request.model")],
                alias="avg_out",
                having="avg_out > 100",
            )
        ],
        request_type=RequestType.SCALAR,
    )
    assert resp.status_code == HTTPStatus.OK, resp.text
    data = get_scalar_table_data(resp.json())
    assert len(data) == 1 and data[0][0] == "gpt-4o", data


def test_ai_aggregation_rejections(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-agg-reject"
    insert_traces(ai_trace(now=now, service=service, in_tokens=10, out_tokens=100))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    def expect_bad_request(query: dict, message: str) -> None:
        resp = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.SCALAR)
        assert resp.status_code == HTTPStatus.BAD_REQUEST, resp.text
        assert message in resp.text, resp.text

    # span-level and trace-level aggregations cannot be mixed in one query
    mixed = BuilderQuery(
        signal="traces",
        query_type="builder_ai_query",
        name="A",
        filter_expression=f"service.name = '{service}'",
        aggregations=[Aggregation(expression="avg(trace.output_tokens)"), Aggregation(expression="count()")],
    )
    expect_bad_request(mixed.to_dict(), "cannot be mixed")

    expect_bad_request(
        ai_aggregation_query(service, "avg(trace.output_tokens)", group_by=[TelemetryFieldKey(name="trace.llm_call_count")]),
        "grouping by trace-level aggregate",
    )

    # a per-trace column has no form inside a combinator predicate, in either grammar
    expect_bad_request(ai_aggregation_query(service, "countIf(trace.llm_call_count EXISTS)"), "over trace-level (trace.) columns is not supported")

    # arithmetic inside an aggregation argument is rejected consistently with logs and traces
    expect_bad_request(ai_aggregation_query(service, "avg(trace.output_tokens + trace.input_tokens)"), "is not a field name")
    expect_bad_request(ai_aggregation_query(service, "sum(trace.output_tokens * 1.5)"), "is not a field name")

    # a bare per-trace column would emit one row per trace instead of one aggregated row
    expect_bad_request(ai_aggregation_query(service, "trace.output_tokens"), "must be inside an aggregation function")

    # the rate interval divides the whole expression, so it may not carry a second aggregation
    expect_bad_request(ai_aggregation_query(service, "rate(trace.trace_id) + avg(trace.output_tokens)"), "combines a rate with another aggregation")

    # order-by is stopped earlier, by request validation
    expect_bad_request(
        ai_aggregation_query(service, "avg(trace.output_tokens)", order=[OrderBy(key=TelemetryFieldKey(name="trace.total_tokens"), direction="desc")]),
        "invalid order by key",
    )


def test_ai_aggregate_over(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-aggregate-over"
    insert_traces(ai_trace_mixed_spans(now=now, service=service, user="alice"))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    for aggregate_over, expected in [(None, 3), ("spans", 3), ("traces", 1)]:
        query = ai_aggregation_query(service, "count()", filter_extra="trace.total_tokens > 100", step_interval=60)
        if aggregate_over:
            query["spec"]["aggregateOver"] = aggregate_over
        resp = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.TIME_SERIES)
        assert resp.status_code == HTTPStatus.OK, resp.text
        assert [v["value"] for v in get_series_values(resp.json(), "A")] == [expected], resp.text

    query = ai_aggregation_query(service, "count()", having="count() > 0", order=[OrderBy(key=TelemetryFieldKey(name="count()"), direction="desc")], limit=1)
    query["spec"]["aggregateOver"] = "traces"
    query["spec"]["aggregations"] += [
        {"expression": "count_distinct(trace_id)"},
        {"expression": "sum(trace.total_tokens) / count()"},
        {"expression": "rate()"},
    ]
    window_seconds = 100
    resp = make_query_request(signoz, token, end_ms - window_seconds * 1000, end_ms, [query], request_type=RequestType.SCALAR)
    assert resp.status_code == HTTPStatus.OK, resp.text
    data = get_scalar_table_data(resp.json())
    assert len(data) == 1 and [float(v) for v in data[0]] == pytest.approx([1, 1, 120, 1 / window_seconds]), data


def test_ai_trace_count_with_total_tokens(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-count-and-tokens"
    insert_traces(ai_trace_mixed_spans(now=now, service=service, user="alice") + ai_trace(now=now, service=service, in_tokens=400, out_tokens=80))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    query = ai_aggregation_query(service, "count()")
    query["spec"]["aggregateOver"] = "traces"
    query["spec"]["aggregations"].append({"expression": "sum(trace.total_tokens)"})
    resp = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.SCALAR)
    assert resp.status_code == HTTPStatus.OK, resp.text
    assert get_scalar_table_data(resp.json()) == [[2, 600]], resp.text


def test_ai_aggregate_over_errors(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
) -> None:
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(datetime.now(tz=UTC))

    use_traces = 'Set spec.aggregateOver to "traces".'
    split = "Put span and trace aggregations in separate queries."
    for aggregate_over, expressions, suggestions in [
        (None, ["count()", "sum(trace.total_tokens)"], [use_traces]),
        (None, ["sum(trace.total_tokens) / count()"], [use_traces]),
        (None, ["p95(duration_nano)", "sum(trace.total_tokens)"], [split]),
        (None, ["rate() + sum(trace.total_tokens)"], []),
        ("spans", ["count(trace.trace_id)", "avg(trace.input_tokens)"], [use_traces]),
        ("traces", ["p95(duration_nano)", "count(trace_id)"], []),
        ("traces", ["rate() + sum(trace.total_tokens)"], []),
    ]:
        query = ai_aggregation_query("ai-it-aggregate-over-invalid", expressions[0])
        query["spec"]["aggregations"] = [{"expression": expr} for expr in expressions]
        if aggregate_over:
            query["spec"]["aggregateOver"] = aggregate_over
        resp = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.SCALAR)
        assert resp.status_code == HTTPStatus.BAD_REQUEST, resp.text
        problems = [problem["message"] for problem in resp.json()["error"]["errors"]]
        for expr in expressions:
            assert any(expr in problem for problem in problems), resp.text
        assert resp.json()["error"].get("suggestions", []) == suggestions, resp.text

    query = ai_aggregation_query("ai-it-aggregate-over-invalid", "rate() + sum(trace.total_tokens)")
    query["spec"]["aggregations"].append({"expression": "p95(duration_nano)"})
    query["spec"]["aggregateOver"] = "traces"
    resp = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.SCALAR)
    assert resp.status_code == HTTPStatus.BAD_REQUEST, resp.text
    problems = [problem["message"] for problem in resp.json()["error"]["errors"]]
    assert len(problems) == 2, resp.text
    assert "rate() + sum(trace.total_tokens)" in problems[0], resp.text
    assert "p95(duration_nano)" in problems[1], resp.text


def test_ai_aggregate_over_route_filter(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    service = "ai-it-aggregate-over-route"
    insert_traces(ai_trace_mixed_spans(now=now, service=service, user="alice") + ai_trace_mixed_spans(now=now, service=service, user="bob"))
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    for aggregate_over, expected in [(None, 0), ("spans", 0), ("traces", 2)]:
        query = ai_aggregation_query(service, "count()", filter_extra="name = 'POST /api/chat'")
        if aggregate_over:
            query["spec"]["aggregateOver"] = aggregate_over
        response = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.SCALAR)
        assert response.status_code == HTTPStatus.OK, response.text
        assert get_scalar_table_data(response.json()) == [[expected]], response.text

    query = ai_aggregation_query(service, "count()", filter_extra="name = 'POST /api/chat'")
    query["spec"]["aggregateOver"] = "traces"
    query["spec"]["aggregations"].extend([{"expression": "count_distinct(trace_id)"}, {"expression": "sum(trace.total_tokens)"}])
    response = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.SCALAR)
    assert response.status_code == HTTPStatus.OK, response.text
    assert get_scalar_table_data(response.json()) == [[2, 2, 240]], response.text

    # One span must match both span conditions.
    query["spec"]["filter"]["expression"] += " AND gen_ai.request.model = 'gpt-4o-mini'"
    response = make_query_request(signoz, token, start_ms, end_ms, [query], request_type=RequestType.SCALAR)
    assert response.status_code == HTTPStatus.OK, response.text
    assert get_scalar_table_data(response.json())[0][0] == 0, response.text


def test_ai_aggregate_over_traces_http_only_service(
    signoz: types.SigNoz,
    create_user_admin: None,
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
) -> None:
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)
    root, _, _, *llm_calls = ai_trace_split_services(now=now, agent_service="ai-it-ingress", llm_service="ai-it-gateway")
    root.name = "POST /ai-ingress"
    insert_traces([root, *llm_calls])
    token = get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD)
    start_ms, end_ms = query_window(now)

    # A service filter requires an AI span in the selected service.
    for condition, expected in [
        ("name = 'POST /ai-ingress'", 1),
        ("service.name = 'ai-it-ingress'", 0),
        ("service.name = 'ai-it-ingress' OR name = 'never-matches'", 0),
        ("(service.name = 'ai-it-ingress' OR name = 'never-matches') AND trace.total_tokens > 100", 0),
        ("service.name = 'ai-it-ingress' OR name = 'POST /ai-ingress'", 1),
        ("name = 'never-matches' OR resource.service.name = 'ai-it-gateway'", 1),
        ("(service.name = 'ai-it-ingress' AND name = 'POST /ai-ingress') OR (service.name = 'ai-it-gateway' AND name = 'never-matches')", 0),
        ("name = 'POST /ai-ingress' AND (service.name = 'ai-it-ingress' OR gen_ai.request.model = 'gpt-4o-mini')", 0),
        ("(service.name = 'ai-it-ingress' OR service.name = 'ai-it-gateway') AND name = 'POST /ai-ingress'", 0),
        ("service.name = 'ai-it-ingress' AND name = 'POST /ai-ingress'", 0),
        ("service.name = 'ai-it-ingress' AND name = 'POST /ai-ingress' AND trace.total_tokens > 100", 0),
    ]:
        query = BuilderQuery(signal="traces", query_type="builder_ai_query", name="A", filter_expression=condition)
        response = make_query_request(signoz, token, start_ms, end_ms, [query.to_dict()], request_type="trace")
        assert response.status_code == HTTPStatus.OK, response.text
        assert len(get_rows(response)) == expected, condition

        query.aggregations = [Aggregation(expression="count()")]
        envelope = query.to_dict()
        envelope["spec"]["aggregateOver"] = "traces"
        response = make_query_request(signoz, token, start_ms, end_ms, [envelope], request_type=RequestType.SCALAR)
        assert response.status_code == HTTPStatus.OK, response.text
        assert get_scalar_table_data(response.json()) == [[expected]], condition
