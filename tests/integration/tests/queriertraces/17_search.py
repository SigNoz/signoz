from collections.abc import Callable
from datetime import timedelta
from http import HTTPStatus

import pytest

from fixtures import types
from fixtures.auth import USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD
from fixtures.querier import BuilderQuery, OrderBy, RequestType, TelemetryFieldKey, get_attribute_backend_now, get_rows, make_query_request
from fixtures.traces import TraceIdGenerator, Traces, TracesEvent, TracesKind, TracesStatusCode


@pytest.mark.parametrize(
    "expression,expected_names",
    [
        pytest.param("search('worldpay')", {"call-worldpay", "charge-card", "post-payment", "notify", "edge-proxy", "sdk-call"}, id="every_part"),
        pytest.param("search('WORLDPAY')", {"call-worldpay", "charge-card", "post-payment", "notify", "edge-proxy", "sdk-call"}, id="case_insensitive"),
        pytest.param("search('worldpay', span)", {"call-worldpay", "charge-card"}, id="scope_span"),
        pytest.param("search('worldpay', attribute)", {"post-payment"}, id="scope_attribute"),
        pytest.param("search('worldpay', resource)", {"edge-proxy"}, id="scope_resource"),
        pytest.param("search('worldpay', event)", {"notify"}, id="scope_event"),
        pytest.param("search('worldpay', scope)", {"sdk-call"}, id="scope_scope"),
        pytest.param("search('lib.lang', scope)", {"sdk-call"}, id="scope_attribute_name"),
        pytest.param("search('worldpay', attribute, resource)", {"post-payment", "edge-proxy"}, id="scopes_union"),
        pytest.param("search('payment.provider')", {"post-payment"}, id="attribute_name"),
        pytest.param("NOT search('worldpay')", {"render-receipt"}, id="negated"),
        pytest.param("search('worldpay') AND has_error = true", {"charge-card"}, id="and_field_filter"),
    ],
)
@pytest.mark.parametrize("attribute_backend", ["map", "json"])
def test_traces_search(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    insert_traces: Callable[[list[Traces]], None],
    attribute_backend: str,
    expression: str,
    expected_names: set[str],
) -> None:
    """Each span carries the text in a different part, so search() and each scope reach exactly the right ones."""
    now = get_attribute_backend_now(signoz, attribute_backend).replace(second=0, microsecond=0)
    write_mode = "json_only" if attribute_backend == "json" else "legacy_only"
    shop = {"service.name": "shop"}

    def span(offset_s: int, name: str, **kwargs) -> Traces:
        kwargs.setdefault("resources", shop)
        return Traces(
            timestamp=now - timedelta(seconds=offset_s),
            duration=timedelta(seconds=1),
            trace_id=TraceIdGenerator.trace_id(),
            span_id=TraceIdGenerator.span_id(),
            name=name,
            kind=TracesKind.SPAN_KIND_SERVER,
            attribute_write_mode=write_mode,
            **kwargs,
        )

    insert_traces(
        [
            span(1, "call-worldpay"),
            span(2, "charge-card", status_code=TracesStatusCode.STATUS_CODE_ERROR, status_message="Worldpay declined the card"),
            span(3, "post-payment", attributes={"payment.provider": "worldpay"}),
            span(4, "notify", events=[TracesEvent("retry", now - timedelta(seconds=4), {"reason": "worldpay timeout"})]),
            span(5, "edge-proxy", resources={"service.name": "worldpay-edge"}),
            span(6, "render-receipt"),
            span(7, "sdk-call", scope={"name": "worldpay-sdk", "version": "1.2.0", "attributes": {"lib.lang": "go"}}),
        ]
    )

    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        start_ms=int((now - timedelta(minutes=5)).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=RequestType.RAW,
        queries=[
            BuilderQuery(
                signal="traces",
                name="A",
                limit=100,
                filter_expression=expression,
                select_fields=[TelemetryFieldKey("span.name")],
                order=[OrderBy(TelemetryFieldKey("timestamp"), "desc")],
            ).to_dict()
        ],
    )

    assert response.status_code == HTTPStatus.OK, response.text
    assert {row["data"]["name"] for row in get_rows(response)} == expected_names


@pytest.mark.parametrize(
    "expression,expected_error",
    [
        pytest.param("search('worldpay', body)", "invalid search scope", id="scope_not_on_spans"),
        pytest.param("worldpay", "full text search is not supported", id="bare_word"),
    ],
)
def test_traces_search_rejected(
    signoz: types.SigNoz,
    create_user_admin: None,  # pylint: disable=unused-argument
    get_token: Callable[[str, str], str],
    expression: str,
    expected_error: str,
) -> None:
    """A scope a span does not have, and text outside search(), are rejected with a 400."""
    now = get_attribute_backend_now(signoz, "json").replace(second=0, microsecond=0)
    response = make_query_request(
        signoz,
        get_token(USER_ADMIN_EMAIL, USER_ADMIN_PASSWORD),
        start_ms=int((now - timedelta(minutes=5)).timestamp() * 1000),
        end_ms=int(now.timestamp() * 1000),
        request_type=RequestType.RAW,
        queries=[BuilderQuery(signal="traces", name="A", limit=10, filter_expression=expression).to_dict()],
    )

    assert response.status_code == HTTPStatus.BAD_REQUEST, response.text
    assert expected_error in response.text
