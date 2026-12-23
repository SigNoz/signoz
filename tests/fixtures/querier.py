from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from http import HTTPStatus
from typing import Any

import pytest
import requests

from fixtures import types
from fixtures.logs import Logs
from fixtures.traces import TraceIdGenerator, Traces, TracesKind, TracesStatusCode

DEFAULT_STEP_INTERVAL = 60  # seconds
DEFAULT_TOLERANCE = 1e-9
QUERY_TIMEOUT = 30  # seconds


@dataclass
class TelemetryFieldKey:
    name: str
    field_data_type: str | None = None
    field_context: str | None = None

    def to_dict(self) -> dict:
        return {
            "name": self.name,
            "fieldDataType": self.field_data_type,
            "fieldContext": self.field_context,
        }


class RequestType:
    RAW = "raw"
    TIME_SERIES = "time_series"
    SCALAR = "scalar"
    TABLE = "table"
    HEATMAP = "heatmap"
    DISTRIBUTION = "distribution"


@dataclass
class Aggregation:
    expression: str
    alias: str | None = None

    def to_dict(self) -> dict:
        agg: dict[str, Any] = {"expression": self.expression}
        if self.alias:
            agg["alias"] = self.alias
        return agg


@dataclass
class MetricAggregation:
    metric_name: str
    time_aggregation: str
    space_aggregation: str
    temporality: str = "cumulative"

    def to_dict(self) -> dict:
        agg: dict[str, Any] = {
            "metricName": self.metric_name,
            "timeAggregation": self.time_aggregation,
            "spaceAggregation": self.space_aggregation,
            "temporality": self.temporality,
        }
        return agg


@dataclass
class OrderBy:
    key: TelemetryFieldKey
    direction: str = "asc"

    def to_dict(self) -> dict:
        return {"key": self.key.to_dict(), "direction": self.direction}


@dataclass
class BuilderQuery:
    signal: str
    name: str = "A"
    source: str | None = None
    query_type: str = "builder_query"
    limit: int | None = None
    offset: int | None = None
    filter_expression: str | None = None
    having_expression: str | None = None
    select_fields: list[TelemetryFieldKey] | None = None
    order: list[OrderBy] | None = None
    aggregations: list[Aggregation | MetricAggregation] | None = None
    group_by: list[TelemetryFieldKey] | None = None
    step_interval: int | None = None

    def to_dict(self) -> dict:
        spec: dict[str, Any] = {
            "signal": self.signal,
            "name": self.name,
        }
        if self.source:
            spec["source"] = self.source
        if self.limit is not None:
            spec["limit"] = self.limit
        if self.offset is not None:
            spec["offset"] = self.offset
        if self.filter_expression:
            spec["filter"] = {"expression": self.filter_expression}
        if self.having_expression:
            spec["having"] = {"expression": self.having_expression}
        if self.select_fields:
            spec["selectFields"] = [f.to_dict() for f in self.select_fields]
        if self.order:
            spec["order"] = [o.to_dict() if hasattr(o, "to_dict") else o for o in self.order]
        if self.aggregations:
            spec["aggregations"] = [agg.to_dict() if hasattr(agg, "to_dict") else agg for agg in self.aggregations]
        if self.group_by:
            spec["groupBy"] = [k.to_dict() for k in self.group_by]
        if self.step_interval is not None:
            spec["stepInterval"] = self.step_interval

        return {"type": self.query_type, "spec": spec}


@dataclass
class TraceOperatorQuery:
    name: str
    expression: str
    return_spans_from: str | None = None
    limit: int | None = None
    order: list[OrderBy] | None = None
    select_fields: list[TelemetryFieldKey] | None = None

    def to_dict(self) -> dict:
        spec: dict[str, Any] = {
            "name": self.name,
            "expression": self.expression,
        }
        if self.return_spans_from is not None:
            spec["returnSpansFrom"] = self.return_spans_from
        if self.limit is not None:
            spec["limit"] = self.limit
        if self.order:
            spec["order"] = [o.to_dict() if hasattr(o, "to_dict") else o for o in self.order]
        if self.select_fields:
            spec["selectFields"] = [f.to_dict() for f in self.select_fields]
        return {"type": "builder_trace_operator", "spec": spec}


@dataclass
class QueryRangeRequest:
    start: int  # nanoseconds
    end: int  # nanoseconds
    queries: list[BuilderQuery | TraceOperatorQuery]
    request_type: str | None = "raw"

    def to_dict(self) -> dict:
        body: dict[str, Any] = {
            "start": self.start,
            "end": self.end,
            "compositeQuery": {
                "queries": [q.to_dict() for q in self.queries],
            },
        }
        if self.request_type is not None:
            body["requestType"] = self.request_type
        return body


def make_query_request(
    signoz: types.SigNoz,
    token: str,
    start_ms: int,
    end_ms: int,
    queries: list[dict],
    *,
    request_type: str = RequestType.TIME_SERIES,
    format_options: dict | None = None,
    variables: dict | None = None,
    no_cache: bool = True,
    timeout: int = QUERY_TIMEOUT,
) -> requests.Response:
    if format_options is None:
        format_options = {"formatTableResultForUI": False, "fillGaps": False}

    payload = {
        "schemaVersion": "v1",
        "start": start_ms,
        "end": end_ms,
        "requestType": request_type,
        "compositeQuery": {"queries": queries},
        "formatOptions": format_options,
        "noCache": no_cache,
    }
    if variables:
        payload["variables"] = variables

    return requests.post(
        signoz.self.host_configs["8080"].get("/api/v5/query_range"),
        timeout=timeout,
        headers={"authorization": f"Bearer {token}"},
        json=payload,
    )


def make_preview_query_request(
    signoz: types.SigNoz,
    token: str,
    start_ms: int,
    end_ms: int,
    queries: list[dict],
    *,
    request_type: str = RequestType.TIME_SERIES,
    format_options: dict | None = None,
    variables: dict | None = None,
    verbose: bool = True,
    timeout: int = QUERY_TIMEOUT,
) -> requests.Response:
    """Dry-run the same payload as make_query_request against /query_range/preview.
    Verbose (the default) renders the underlying ClickHouse statement per query."""
    if format_options is None:
        format_options = {"formatTableResultForUI": False, "fillGaps": False}

    payload = {
        "schemaVersion": "v1",
        "start": start_ms,
        "end": end_ms,
        "requestType": request_type,
        "compositeQuery": {"queries": queries},
        "formatOptions": format_options,
    }
    if variables:
        payload["variables"] = variables

    return requests.post(
        signoz.self.host_configs["8080"].get("/api/v5/query_range/preview"),
        params={"verbose": str(verbose).lower()},
        timeout=timeout,
        headers={"authorization": f"Bearer {token}"},
        json=payload,
    )


def get_preview_statements(response: requests.Response, name: str) -> list[dict[str, Any]]:
    """The rendered statements for the named query in a preview response."""
    assert response.status_code == HTTPStatus.OK, response.text
    preview = response.json()["data"]["compositeQuery"][name]
    assert preview["valid"], f"preview for query {name} is invalid: {preview['error']}"
    return preview["statements"]


def get_preview_sql(response: requests.Response, name: str) -> str:
    """The single rendered ClickHouse statement for the named query in a preview response."""
    statements = get_preview_statements(response, name)
    assert len(statements) == 1, f"expected 1 statement for query {name}, got {len(statements)}"
    return statements[0]["db.statement.query"]


def aligned_epoch(ago: timedelta, step_seconds: int = DEFAULT_STEP_INTERVAL) -> int:
    """Epoch seconds for `now - ago`, floored to a step boundary so seeded
    points land exactly on the query's toStartOfInterval buckets."""
    epoch = (int((datetime.now(tz=UTC) - ago).timestamp()) // step_seconds) * step_seconds
    if epoch % 3600 == 0:
        epoch += step_seconds
    return epoch


def query_metric_values(  # pylint: disable=too-many-arguments,too-many-positional-arguments
    signoz: types.SigNoz,
    token: str,
    metric_name: str,
    start_epoch: int,
    end_epoch: int,
    time_agg: str,
    space_agg: str,
    step_interval: int = DEFAULT_STEP_INTERVAL,
) -> list[dict]:
    """Run a single metrics builder query over [start_epoch, end_epoch) in
    epoch seconds and return its series values sorted by timestamp."""
    response = make_query_request(
        signoz,
        token,
        start_ms=start_epoch * 1000,
        end_ms=end_epoch * 1000,
        queries=[build_builder_query("A", metric_name, time_agg, space_agg, step_interval=step_interval)],
    )
    assert response.status_code == HTTPStatus.OK, response.text
    return sorted(get_series_values(response.json(), "A"), key=lambda v: v["timestamp"])


def build_builder_query(
    name: str,
    metric_name: str,
    time_aggregation: str,
    space_aggregation: str,
    *,
    comparisonSpaceAggregationParam: dict | None = None,
    temporality: str | None = None,
    source: str | None = None,
    step_interval: int = DEFAULT_STEP_INTERVAL,
    group_by: list[str] | None = None,
    filter_expression: str | None = None,
    functions: list[dict] | None = None,
    bucket_options: dict | None = None,
    disabled: bool = False,
    order: list[dict] | None = None,
    limit: int | None = None,
    offset: int | None = None,
) -> dict:
    spec: dict[str, Any] = {
        "name": name,
        "signal": "metrics",
        "aggregations": [
            {
                "metricName": metric_name,
                "timeAggregation": time_aggregation,
                "spaceAggregation": space_aggregation,
            }
        ],
        "stepInterval": step_interval,
        "disabled": disabled,
    }
    if source:
        spec["source"] = source
    if temporality:
        spec["aggregations"][0]["temporality"] = temporality
    if comparisonSpaceAggregationParam:
        spec["aggregations"][0]["comparisonSpaceAggregationParam"] = comparisonSpaceAggregationParam
    if bucket_options is not None:
        spec["bucketOptions"] = bucket_options
    if group_by:
        spec["groupBy"] = [
            {
                "name": label,
            }
            for label in group_by
        ]

    if filter_expression:
        spec["filter"] = {"expression": filter_expression}

    if functions:
        spec["functions"] = functions

    if order:
        spec["order"] = order

    if limit is not None:
        spec["limit"] = limit

    if offset is not None:
        spec["offset"] = offset

    return {"type": "builder_query", "spec": spec}


def build_formula_query(
    name: str,
    expression: str,
    *,
    functions: list[dict] | None = None,
    bucket_options: dict | None = None,
    disabled: bool = False,
    order: list[dict] | None = None,
    limit: int | None = None,
    offset: int | None = None,
    having_expression: str | None = None,
) -> dict:
    spec: dict[str, Any] = {
        "name": name,
        "expression": expression,
        "disabled": disabled,
    }
    if functions:
        spec["functions"] = functions
    if bucket_options is not None:
        spec["bucketOptions"] = bucket_options
    if order:
        spec["order"] = order
    if limit is not None:
        spec["limit"] = limit
    if offset is not None:
        spec["offset"] = offset
    if having_expression:
        spec["having"] = {"expression": having_expression}
    return {"type": "builder_formula", "spec": spec}


def build_log_bucket_options(scale: int | None = None) -> dict:
    spec: dict[str, Any] = {}
    if scale is not None:
        spec["scale"] = scale
    return {"kind": "log", "spec": spec}


def build_linear_bucket_options(max_value: float, num_buckets: int | None = None) -> dict:
    spec: dict[str, Any] = {"maxValue": max_value}
    if num_buckets is not None:
        spec["numBuckets"] = num_buckets
    return {"kind": "linear", "spec": spec}


def build_function(name: str, *args: Any) -> dict:
    func: dict[str, Any] = {"name": name}
    if args:
        func["args"] = [{"value": arg} for arg in args]
    return func


def get_series_values(response_json: dict, query_name: str) -> list[dict]:
    results = response_json.get("data", {}).get("data", {}).get("results", [])
    result = find_named_result(results, query_name)
    if not result:
        return []
    aggregations = result.get("aggregations", [])
    if not aggregations:
        return []
    # at the time of writing this, the series is always a list with one element
    series = aggregations[0].get("series", [])
    if not series:
        return []
    return series[0].get("values", [])


def get_all_series(response_json: dict, query_name: str) -> list[dict]:
    results = response_json.get("data", {}).get("data", {}).get("results", [])
    result = find_named_result(results, query_name)
    if not result:
        return []
    aggregations = result.get("aggregations", [])
    if not aggregations:
        return []
    # at the time of writing this, the series is always a list with one element
    return aggregations[0].get("series", [])


def get_buckets(response_json: dict, query_name: str) -> list[float]:
    """The ascending bucket upper bounds a heatmap or distribution result's counts are positional against.
    A point or distribution holds one more count than there are bounds: the trailing one is the open-above overflow."""
    results = response_json.get("data", {}).get("data", {}).get("results", [])
    result = find_named_result(results, query_name)
    if not result:
        return []
    aggregations = result.get("aggregations", [])
    if not aggregations:
        return []
    return aggregations[0].get("meta", {}).get("buckets", [])


def get_heatmap_columns(response_json: dict, query_name: str) -> list[dict]:
    """A heatmap result's points for its single series, oldest first."""
    return sorted(get_series_values(response_json, query_name), key=lambda point: point["timestamp"])


def get_scalar_value(response_json: dict, query_name: str) -> float | None:
    values = get_series_values(response_json, query_name)
    if values:
        return values[0].get("value")
    return None


def get_all_warnings(response_json: dict) -> list[dict]:
    return response_json.get("data", {}).get("warning", {}).get("warnings", [])


def get_error_message(response_json: dict) -> str:
    return response_json.get("error", {}).get("message", "")


def compare_values(
    v1: float,
    v2: float,
    tolerance: float = DEFAULT_TOLERANCE,
) -> bool:
    return abs(v1 - v2) <= tolerance


def compare_series_values(
    values1: list[dict],
    values2: list[dict],
    tolerance: float = DEFAULT_TOLERANCE,
) -> bool:
    if len(values1) != len(values2):
        return False

    sorted1 = sorted(values1, key=lambda x: x["timestamp"])
    sorted2 = sorted(values2, key=lambda x: x["timestamp"])

    for v1, v2 in zip(sorted1, sorted2):
        if v1["timestamp"] != v2["timestamp"]:
            return False
        if not compare_values(v1["value"], v2["value"], tolerance):
            return False
    return True


def compare_all_series(
    series1: list[dict],
    series2: list[dict],
    tolerance: float = DEFAULT_TOLERANCE,
) -> bool:
    if len(series1) != len(series2):
        return False

    # oh my lovely python
    def series_key(s: dict) -> str:
        labels = s.get("labels", [])
        return str(sorted([(lbl.get("key", {}).get("name", ""), lbl.get("value", "")) for lbl in labels]))

    sorted1 = sorted(series1, key=series_key)
    sorted2 = sorted(series2, key=series_key)

    for s1, s2 in zip(sorted1, sorted2):
        if series_key(s1) != series_key(s2):
            return False
        if not compare_series_values(
            s1.get("values", []),
            s2.get("values", []),
            tolerance,
        ):
            return False
    return True


def assert_results_equal(
    result_cached: dict,
    result_no_cache: dict,
    query_name: str,
    context: str,
    tolerance: float = DEFAULT_TOLERANCE,
) -> None:
    values_cached = get_series_values(result_cached, query_name)
    values_no_cache = get_series_values(result_no_cache, query_name)

    sorted_cached = sorted(values_cached, key=lambda x: x["timestamp"])
    sorted_no_cache = sorted(values_no_cache, key=lambda x: x["timestamp"])

    assert len(sorted_cached) == len(sorted_no_cache), f"{context}: Different number of values. Cached: {len(sorted_cached)}, No-cache: {len(sorted_no_cache)}\nCached timestamps: {[v['timestamp'] for v in sorted_cached]}\nNo-cache timestamps: {[v['timestamp'] for v in sorted_no_cache]}"

    for v_cached, v_no_cache in zip(sorted_cached, sorted_no_cache):
        assert v_cached["timestamp"] == v_no_cache["timestamp"], f"{context}: Timestamp mismatch. Cached: {v_cached['timestamp']}, No-cache: {v_no_cache['timestamp']}"
        assert compare_values(v_cached["value"], v_no_cache["value"], tolerance), f"{context}: Value mismatch at timestamp {v_cached['timestamp']}. Cached: {v_cached['value']}, No-cache: {v_no_cache['value']}"


def assert_all_series_equal(
    result_cached: dict,
    result_no_cache: dict,
    query_name: str,
    context: str,
    tolerance: float = DEFAULT_TOLERANCE,
) -> None:
    series_cached = get_all_series(result_cached, query_name)
    series_no_cache = get_all_series(result_no_cache, query_name)

    assert compare_all_series(series_cached, series_no_cache, tolerance), f"{context}: Cached series differ from non-cached series"


def expected_minutely_bucket_timestamps_ms(now: datetime) -> list[list[int]]:
    previous_five = [int((now - timedelta(minutes=m)).timestamp() * 1000) for m in range(5, 0, -1)]
    with_current = previous_five + [int(now.timestamp() * 1000)]
    return [previous_five, with_current]


def assert_minutely_bucket_timestamps(
    points: list[dict[str, Any]],
    now: datetime,
    *,
    context: str,
) -> list[int]:
    expected = expected_minutely_bucket_timestamps_ms(now)
    actual = [p["timestamp"] for p in points]
    assert actual in expected, f"Unexpected timestamps for {context}: {actual}"
    return actual


def assert_minutely_bucket_values(
    points: list[dict[str, Any]],
    now: datetime,
    *,
    expected_by_ts: dict[int, float],
    context: str,
) -> None:
    timestamps = assert_minutely_bucket_timestamps(points, now, context=context)
    expected = {ts: 0 for ts in timestamps}
    expected.update(expected_by_ts)

    for point in points:
        ts = point["timestamp"]
        assert point["value"] == expected[ts], f"Unexpected value for {context} at timestamp={ts}: got {point['value']}, expected {expected[ts]}"


def index_series_by_label(
    series: list[dict[str, Any]],
    label_name: str,
) -> dict[str, dict[str, Any]]:
    series_by_label: dict[str, dict[str, Any]] = {}
    for s in series:
        label = next(
            (l for l in s.get("labels", []) if l.get("key", {}).get("name") == label_name),
            None,
        )
        assert label is not None, f"Expected {label_name} label in series"
        series_by_label[label["value"]] = s
    return series_by_label


def assert_grouped_series(
    series_by_group: dict[str, dict],
    expected_values_by_group: dict[str, dict[int, int]],
) -> None:
    assert set(series_by_group.keys()) == set(expected_values_by_group.keys())

    for group_name, expected_by_ts in expected_values_by_group.items():
        actual_values = sorted(
            series_by_group[group_name]["values"],
            key=lambda value: value["timestamp"],
        )
        expected_values = [{"timestamp": timestamp, "value": value} for timestamp, value in sorted(expected_by_ts.items())]
        assert actual_values == expected_values


def find_named_result(
    results: list[dict[str, Any]],
    name: str,
) -> dict[str, Any] | None:
    return next(
        (r for r in results if r.get("name") == name or r.get("queryName") == name or (r.get("spec") or {}).get("name") == name),
        None,
    )


def assert_scalar_value(
    response: requests.Response,
    name: str,
    expected: Any,
    *,
    row: int = 0,
    col: int = 0,
) -> None:
    """Assert that the named scalar result has `expected` at data[row][col]."""
    result = find_named_result(response.json()["data"]["data"]["results"], name)
    assert result is not None, f"no result for query {name}"
    assert result["data"][row][col] == expected, f"expected {expected} at [{row}][{col}], got {result['data'][row][col]}"


def assert_grouped_scalar(
    response: requests.Response,
    name: str,
    *,
    expected_groups: int,
    expected_columns: int,
    last_col_value: Any | None = None,
) -> None:
    """Assert grouped scalar result has the expected column count and group count.
    If `last_col_value` is set and there is exactly one group, also assert the
    last column of that single row equals it (a common aggregation-value check)."""
    result = find_named_result(response.json()["data"]["data"]["results"], name)
    assert result is not None, f"no result for query {name}"
    columns = result["columns"]
    rows = result["data"]
    assert len(columns) == expected_columns, f"expected {expected_columns} columns, got {len(columns)}: {columns}"
    assert len(rows) == expected_groups, f"expected {expected_groups} groups, got {len(rows)}: {rows}"
    if last_col_value is not None and expected_groups == 1:
        assert rows[0][-1] == last_col_value, f"expected last col {last_col_value}, got row {rows[0]}"


def assert_raw_row_subset(
    response: requests.Response,
    name: str,
    expected: dict[str, Any],
    *,
    row: int = 0,
) -> None:
    """Assert that the named raw result's rows[row]['data'] is a superset of `expected`."""
    result = find_named_result(response.json()["data"]["data"]["results"], name)
    assert result is not None, f"no result for query {name}"
    rows = result["rows"]
    assert rows is not None, f"no rows for query {name}"
    data = rows[row]["data"]
    assert expected.items() <= data.items(), f"expected subset {expected}, got data {data}"


def build_scalar_query(
    name: str,
    signal: str,
    aggregations: list[dict],
    *,
    source: str | None = None,
    group_by: list[dict] | None = None,
    order: list[dict] | None = None,
    limit: int | None = None,
    offset: int | None = None,
    filter_expression: str | None = None,
    having_expression: str | None = None,
    step_interval: int = DEFAULT_STEP_INTERVAL,
    disabled: bool = False,
    functions: list[dict] | None = None,
) -> dict:
    spec: dict[str, Any] = {
        "name": name,
        "signal": signal,
        "stepInterval": step_interval,
        "disabled": disabled,
        "aggregations": aggregations,
    }

    if source:
        spec["source"] = source

    if group_by:
        spec["groupBy"] = group_by

    if order:
        spec["order"] = order

    if limit is not None:
        spec["limit"] = limit

    if offset is not None:
        spec["offset"] = offset

    if filter_expression:
        spec["filter"] = {"expression": filter_expression}

    if having_expression:
        spec["having"] = {"expression": having_expression}

    if functions:
        spec["functions"] = functions

    return {"type": "builder_query", "spec": spec}


def build_heatmap_query(
    name: str,
    signal: str,
    expression: str,
    *,
    source: str | None = None,
    group_by: list[dict] | None = None,
    order: list[dict] | None = None,
    limit: int | None = None,
    filter_expression: str | None = None,
    bucket_options: dict | None = None,
    step_interval: int = DEFAULT_STEP_INTERVAL,
    disabled: bool = False,
) -> dict:
    """Omitting bucket_options leaves the server's default log axis."""
    spec: dict[str, Any] = {
        "name": name,
        "signal": signal,
        "stepInterval": step_interval,
        "aggregations": [{"expression": expression}],
        "disabled": disabled,
    }

    if source:
        spec["source"] = source

    if group_by:
        spec["groupBy"] = group_by

    if order:
        spec["order"] = order

    if limit is not None:
        spec["limit"] = limit

    if filter_expression:
        spec["filter"] = {"expression": filter_expression}

    if bucket_options is not None:
        spec["bucketOptions"] = bucket_options

    return {"type": "builder_query", "spec": spec}


def build_traces_scalar_query(
    aggregations: list[dict],
    *,
    name: str = "A",
    group_by: list[dict] | None = None,
    order: list[dict] | None = None,
    limit: int | None = None,
    filter_expression: str | None = None,
    having_expression: str | None = None,
    step_interval: int = DEFAULT_STEP_INTERVAL,
    disabled: bool = False,
    functions: list[dict] | None = None,
) -> dict:
    """build_scalar_query pinned to the traces signal, with name defaulting to 'A'."""
    return build_scalar_query(
        name=name,
        signal="traces",
        aggregations=aggregations,
        group_by=group_by,
        order=order,
        limit=limit,
        filter_expression=filter_expression,
        having_expression=having_expression,
        step_interval=step_interval,
        disabled=disabled,
        functions=functions,
    )


def build_raw_query(
    name: str,
    signal: str,
    *,
    order: list[dict] | None = None,
    limit: int | None = None,
    filter_expression: str | None = None,
    select_fields: list[dict] | None = None,
    step_interval: int = DEFAULT_STEP_INTERVAL,
    disabled: bool = False,
) -> dict:
    spec: dict[str, Any] = {
        "name": name,
        "signal": signal,
        "stepInterval": step_interval,
        "disabled": disabled,
    }

    if order:
        spec["order"] = order

    if limit is not None:
        spec["limit"] = limit

    if filter_expression:
        spec["filter"] = {"expression": filter_expression}

    if select_fields:
        spec["selectFields"] = select_fields

    return {"type": "builder_query", "spec": spec}


def build_group_by_field(
    name: str,
    field_data_type: str = "string",
    field_context: str = "resource",
) -> dict:
    return {
        "name": name,
        "fieldDataType": field_data_type,
        "fieldContext": field_context,
    }


def build_order_by(name: str, direction: str = "desc") -> dict:
    return {"key": {"name": name}, "direction": direction}


def build_aggregation(expression: str, alias: str | None = None) -> dict:
    agg: dict[str, Any] = {"expression": expression}
    if alias:
        agg["alias"] = alias
    return agg


def build_metrics_aggregation(
    metric_name: str,
    time_aggregation: str,
    space_aggregation: str,
    temporality: str = "cumulative",
    reduce_to: str | None = None,
) -> dict:
    agg = {
        "metricName": metric_name,
        "temporality": temporality,
        "timeAggregation": time_aggregation,
        "spaceAggregation": space_aggregation,
    }
    if reduce_to:
        agg["reduceTo"] = reduce_to
    return agg


def get_scalar_table_data(response_json: dict) -> list[list[Any]]:
    results = response_json.get("data", {}).get("data", {}).get("results", [])
    if not results:
        return []
    return results[0].get("data", [])


def get_scalar_columns(response_json: dict) -> list[dict]:
    results = response_json.get("data", {}).get("data", {}).get("results", [])
    if not results:
        return []
    return results[0].get("columns", [])


def get_rows(response: requests.Response) -> list[dict[str, Any]]:
    assert response.json()["status"] == "success"
    results = response.json()["data"]["data"]["results"]
    assert len(results) == 1
    # The server returns rows:null (not []) when there are 0 matching logs.
    return results[0].get("rows") or []


def get_column_data_from_response(response_json: dict, column_name: str) -> list[Any]:
    results = response_json.get("data", {}).get("data", {}).get("results", [])
    if not results:
        return []
    rows = results[0].get("rows") or []
    return [row["data"][column_name] for row in rows if column_name in row.get("data", {})]


def assert_scalar_result_order(
    data: list[list[Any]],
    expected_order: list[tuple],
    context: str = "",
) -> None:
    assert len(data) == len(expected_order), f"{context}: Expected {len(expected_order)} rows, got {len(data)}. Data: {data}"

    for i, (row, expected) in enumerate(zip(data, expected_order)):
        for j, expected_val in enumerate(expected):
            actual_val = row[j]
            assert actual_val == expected_val, f"{context}: Row {i}, column {j} mismatch. Expected {expected_val}, got {actual_val}. Full row: {row}, expected: {expected}"


def assert_scalar_column_order(
    data: list[list[Any]],
    column_index: int,
    expected_values: list[Any],
    context: str = "",
) -> None:
    assert len(data) == len(expected_values), f"{context}: Expected {len(expected_values)} rows, got {len(data)}"

    actual_values = [row[column_index] for row in data]
    assert actual_values == expected_values, f"{context}: Column {column_index} order mismatch. Expected {expected_values}, got {actual_values}"


def format_timestamp(dt: datetime) -> str:
    """
    Format a datetime object to match the API's timestamp format.
    The API returns timestamps with minimal fractional seconds precision.
    Example: 2026-02-03T20:54:56.5Z for 500000 microseconds
    """
    base_str = dt.strftime("%Y-%m-%dT%H:%M:%S")
    if dt.microsecond:
        # Convert microseconds to fractional seconds and strip trailing zeros
        fractional = f"{dt.microsecond / 1000000:.6f}"[2:].rstrip("0")
        return f"{base_str}.{fractional}Z"
    return f"{base_str}Z"


def assert_identical_query_response(response1: requests.Response, response2: requests.Response) -> None:
    """
    Assert that two query responses are identical in status and data.
    """
    assert response1.status_code == response2.status_code, "Status codes do not match"
    if response1.status_code == HTTPStatus.OK:
        assert response1.json()["status"] == response2.json()["status"], "Response statuses do not match"
        assert response1.json()["data"]["data"]["results"] == response2.json()["data"]["data"]["results"], "Response data do not match"


def assert_distribution_sums_heatmap(
    signoz: types.SigNoz,
    token: str,
    start_ms: int,
    end_ms: int,
    queries: list[dict],
    heatmap: requests.Response,
    *,
    no_cache: bool = True,
) -> None:
    """A distribution request over the queries a heatmap was drawn from answers with that heatmap's
    columns added up: the same aggregations and buckets, and for each series one count per bucket
    plus the overflow under the same labels, and the percentiles every series' counts rank to
    together, with nothing time-shaped."""
    response = make_query_request(signoz, token, start_ms, end_ms, queries, request_type=RequestType.DISTRIBUTION, no_cache=no_cache)
    assert response.status_code == HTTPStatus.OK, response.text
    data = response.json()
    assert data["data"]["type"] == RequestType.DISTRIBUTION, f"response type: {data['data']['type']}"

    def labels_of(item: dict) -> tuple:
        return tuple(sorted((label["key"]["name"], str(label["value"])) for label in item.get("labels") or []))

    heatmap_results = {result["queryName"]: result for result in heatmap.json()["data"]["data"]["results"]}
    distribution_results = {result["queryName"]: result for result in data["data"]["data"]["results"]}
    assert set(distribution_results) == set(heatmap_results), f"distribution results {sorted(distribution_results)}, heatmap results {sorted(heatmap_results)}"

    for name, heatmap_result in heatmap_results.items():
        heatmap_aggregations = heatmap_result.get("aggregations") or []
        distribution_aggregations = distribution_results[name].get("aggregations") or []
        assert [(aggregation["index"], aggregation["alias"], aggregation.get("meta", {})) for aggregation in distribution_aggregations] == [(aggregation["index"], aggregation["alias"], aggregation.get("meta", {})) for aggregation in heatmap_aggregations], (
            f"{name}: distribution and heatmap aggregations differ in index, alias or meta"
        )

        for heatmap_aggregation, distribution_aggregation in zip(heatmap_aggregations, distribution_aggregations):
            buckets = heatmap_aggregation.get("meta", {}).get("buckets", [])
            series_by_labels = {labels_of(series): series for series in heatmap_aggregation.get("series") or []}
            distributions_by_labels = {labels_of(distribution): distribution for distribution in distribution_aggregation.get("distributions") or []}
            assert set(distributions_by_labels) == set(series_by_labels), f"{name}: distribution groups {sorted(distributions_by_labels)}, heatmap series {sorted(series_by_labels)}"

            for labels, series in series_by_labels.items():
                distribution = distributions_by_labels[labels]
                assert set(distribution) <= {"labels", "counts"}, f"{name} {dict(labels)}: distribution fields {sorted(distribution)}"
                summed = [sum(column["values"][slot] for column in series.get("values") or [] if slot < len(column.get("values") or [])) for slot in range(len(buckets) + 1)]
                assert distribution["counts"] == pytest.approx(summed), f"{name} {dict(labels)}: distribution counts {distribution['counts']}, heatmap columns add up to {summed}"

            # histogram_quantile over every series' counts added together: interpolated inside the
            # bucket the rank falls in, the last bound past it, the bound itself at or under zero
            totals = [sum(column["values"][slot] for series in series_by_labels.values() for column in series.get("values") or [] if slot < len(column.get("values") or [])) for slot in range(len(buckets) + 1)]
            if sum(totals) == 0 or not buckets:
                assert "percentiles" not in distribution_aggregation, f"{name}: percentiles {distribution_aggregation.get('percentiles')} with nothing to rank"
                continue
            expected = {}
            for percentile, q in (("p50", 0.5), ("p75", 0.75), ("p90", 0.9), ("p95", 0.95), ("p99", 0.99)):
                rank, cumulative, value = q * sum(totals), 0.0, buckets[-1]
                for slot, upper in enumerate(buckets):
                    if cumulative + totals[slot] < rank:
                        cumulative += totals[slot]
                        continue
                    lower = buckets[slot - 1] if slot > 0 else 0.0
                    value = upper if slot == 0 and upper <= 0 else lower + (upper - lower) * (rank - cumulative) / totals[slot]
                    break
                expected[percentile] = value
            assert distribution_aggregation["percentiles"] == pytest.approx(expected), f"{name}: percentiles {distribution_aggregation['percentiles']}, counts rank to {expected}"


# we already create the evolution for resource during schema migration
# since we have to create test data around it, we need to get the evolution time
def get_resource_evolution_time(signoz: types.SigNoz, signal: str) -> datetime:
    return get_column_evolution_time(signoz, signal, "resource", "resource")


# the migrator also seeds the traces attributes JSON rollout at install
def get_attribute_evolution_time(signoz: types.SigNoz, signal: str) -> datetime:
    return get_column_evolution_time(signoz, signal, "attributes", "attribute")


def get_attribute_backend_now(signoz: types.SigNoz, attribute_backend: str) -> datetime:
    """The "now" a test anchors its spans and query window to. "map" sits before the traces
    attributes JSON rollout, where the querier reads only the legacy maps, the same SQL as with
    use_trace_attributes_json off; "json" is the wall clock, after the rollout."""
    if attribute_backend == "map":
        return get_attribute_evolution_time(signoz, "traces") - timedelta(hours=1)
    return datetime.now(tz=UTC)


def get_column_evolution_time(signoz: types.SigNoz, signal: str, column_name: str, field_context: str) -> datetime:
    result = signoz.telemetrystore.conn.query(
        """
        SELECT min(release_time)
        FROM signoz_metadata.distributed_column_evolution_metadata
        WHERE signal = %(signal)s
          AND field_context = %(field_context)s
          AND field_name = '__all__'
          AND column_name = %(column_name)s
        HAVING count() > 0
        """,
        parameters={"signal": signal, "column_name": column_name, "field_context": field_context},
    ).result_rows

    assert result, f"Expected {signal} {column_name} evolution metadata to exist"

    release_time_ns = int(result[0][0])
    return datetime.fromtimestamp(release_time_ns / 1e9, tz=UTC)


def generate_logs_with_corrupt_metadata() -> list[Logs]:
    """
    Specifically, entries with 'id', 'timestamp', 'severity_text', 'severity_number' and 'body' fields in metadata
    """
    now = datetime.now(tz=UTC).replace(second=0, microsecond=0)

    return [
        Logs(
            timestamp=now - timedelta(seconds=4),
            body="POST /integration request received",
            severity_text="INFO",
            resources={
                "deployment.environment": "production",
                "service.name": "http-service",
                "os.type": "linux",
                "host.name": "linux-000",
                "cloud.provider": "integration",
                "cloud.account.id": "000",
                "timestamp": "corrupt_data",
            },
            attributes={
                "net.transport": "IP.TCP",
                "http.scheme": "http",
                "http.user_agent": "Integration Test",
                "http.request.method": "POST",
                "http.response.status_code": "200",
                "severity_text": "corrupt_data",
                "timestamp": "corrupt_data",
            },
            trace_id="1",
        ),
        Logs(
            timestamp=now - timedelta(seconds=3),
            body="SELECT query executed",
            severity_text="DEBUG",
            resources={
                "deployment.environment": "production",
                "service.name": "http-service",
                "os.type": "linux",
                "host.name": "linux-000",
                "cloud.provider": "integration",
                "cloud.account.id": "000",
                "severity_number": "corrupt_data",
                "id": "corrupt_data",
            },
            attributes={
                "db.name": "integration",
                "db.operation": "SELECT",
                "db.statement": "SELECT * FROM integration",
                "trace_id": "2",
            },
        ),
        Logs(
            timestamp=now - timedelta(seconds=2),
            body="HTTP PATCH failed with 404",
            severity_text="WARN",
            resources={
                "deployment.environment": "production",
                "service.name": "http-service",
                "os.type": "linux",
                "host.name": "linux-000",
                "cloud.provider": "integration",
                "cloud.account.id": "000",
                "body": "corrupt_data",
                "trace_id": "3",
            },
            attributes={
                "http.request.method": "PATCH",
                "http.status_code": "404",
                "id": "1",
            },
        ),
        Logs(
            timestamp=now - timedelta(seconds=1),
            body="{'trace_id': '4'}",
            severity_text="ERROR",
            resources={
                "deployment.environment": "production",
                "service.name": "topic-service",
                "os.type": "linux",
                "host.name": "linux-001",
                "cloud.provider": "integration",
                "cloud.account.id": "001",
            },
            attributes={
                "message.type": "SENT",
                "messaging.operation": "publish",
                "messaging.message.id": "001",
                "body": "corrupt_data",
                "timestamp": "corrupt_data",
            },
        ),
    ]


def generate_traces_with_corrupt_metadata(now: datetime | None = None) -> list[Traces]:
    """
    Specifically, entries with 'id', 'timestamp', 'trace_id' and 'duration_nano' fields in metadata
    """
    http_service_trace_id = TraceIdGenerator.trace_id()
    http_service_span_id = TraceIdGenerator.span_id()
    http_service_db_span_id = TraceIdGenerator.span_id()
    http_service_patch_span_id = TraceIdGenerator.span_id()
    topic_service_trace_id = TraceIdGenerator.trace_id()
    topic_service_span_id = TraceIdGenerator.span_id()

    now = (now or datetime.now(tz=UTC)).replace(second=0, microsecond=0)

    return [
        Traces(
            timestamp=now - timedelta(seconds=4),
            duration=timedelta(seconds=3),
            trace_id=http_service_trace_id,
            span_id=http_service_span_id,
            parent_span_id="",
            name="POST /integration",
            kind=TracesKind.SPAN_KIND_SERVER,
            status_code=TracesStatusCode.STATUS_CODE_OK,
            status_message="",
            resources={
                "deployment.environment": "production",
                "service.name": "http-service",
                "os.type": "linux",
                "host.name": "linux-000",
                "cloud.provider": "integration",
                "cloud.account.id": "000",
                "trace_id": "corrupt_data",
                "scope_name": "corrupt_data",
                "scope.scope.name": "corrupt_data",
            },
            attributes={
                "net.transport": "IP.TCP",
                "http.scheme": "http",
                "http.user_agent": "Integration Test",
                "http.request.method": "POST",
                "http.response.status_code": "200",
                "timestamp": "corrupt_data",
                "version": "1.0.0",
                "scope.scope.version": "1.0.0",
            },
            scope={"name": "io.signoz.http.server", "version": "2.0.0"},
        ),
        Traces(
            timestamp=now - timedelta(seconds=3.5),
            duration=timedelta(seconds=5),
            trace_id=http_service_trace_id,
            span_id=http_service_db_span_id,
            parent_span_id=http_service_span_id,
            name="SELECT",
            kind=TracesKind.SPAN_KIND_CLIENT,
            status_code=TracesStatusCode.STATUS_CODE_OK,
            status_message="",
            resources={
                "deployment.environment": "production",
                "service.name": "http-service",
                "os.type": "linux",
                "host.name": "linux-000",
                "cloud.provider": "integration",
                "cloud.account.id": "000",
                "timestamp": "corrupt_data",
                "scope.attributes.name": "corrupt_data",
            },
            attributes={
                "db.name": "integration",
                "db.operation": "SELECT",
                "db.statement": "SELECT * FROM integration",
                "trace_d": "corrupt_data",
                "scope.attributes.version": "corrupt_data",
            },
            scope={
                "name": "io.opentelemetry.contrib.http",
                "version": "1.0.0",
                "attributes": {
                    "telemetry.sdk.language": "cpp",
                    "name": "not-the-real-name",
                    "version": "not-the-real-version",
                    "attributes": "literally-a-key-named-attributes",
                },
            },
        ),
        Traces(
            timestamp=now - timedelta(seconds=3),
            duration=timedelta(seconds=1),
            trace_id=http_service_trace_id,
            span_id=http_service_patch_span_id,
            parent_span_id=http_service_span_id,
            name="HTTP PATCH",
            kind=TracesKind.SPAN_KIND_CLIENT,
            status_code=TracesStatusCode.STATUS_CODE_OK,
            status_message="",
            resources={
                "deployment.environment": "production",
                "service.name": "http-service",
                "os.type": "linux",
                "host.name": "linux-000",
                "cloud.provider": "integration",
                "cloud.account.id": "000",
                "duration_nano": "corrupt_data",
                "scope.scope.attributes.version": "corrupt_data",
            },
            attributes={
                "http.request.method": "PATCH",
                "http.status_code": "404",
                "id": "1",
                "scope.scope.version": "corrupt_data",
            },
            scope={"name": "io.signoz.http.client", "version": "2.0.0"},
        ),
        Traces(
            timestamp=now - timedelta(seconds=1),
            duration=timedelta(seconds=4),
            trace_id=topic_service_trace_id,
            span_id=topic_service_span_id,
            parent_span_id="",
            name="topic publish",
            kind=TracesKind.SPAN_KIND_PRODUCER,
            status_code=TracesStatusCode.STATUS_CODE_OK,
            status_message="",
            resources={
                "deployment.environment": "production",
                "service.name": "topic-service",
                "os.type": "linux",
                "host.name": "linux-001",
                "cloud.provider": "integration",
                "cloud.account.id": "001",
                "scope.scope.version": "corrupt_data",
            },
            attributes={
                "message.type": "SENT",
                "messaging.operation": "publish",
                "messaging.message.id": "001",
                "duration_nano": "corrupt_data",
                "id": 1,
                "scope": "corrupt_data",
                "scope.attributes.name": "corrupt_data",
            },
            scope={"name": "io.signoz.messaging", "version": "3.0.0"},
        ),
    ]


def make_scalar_query_request(
    signoz: types.SigNoz,
    token: str,
    now: datetime,
    queries: list[dict],
    lookback_minutes: int = 5,
) -> requests.Response:
    return requests.post(
        signoz.self.host_configs["8080"].get("/api/v5/query_range"),
        timeout=5,
        headers={"authorization": f"Bearer {token}"},
        json={
            "schemaVersion": "v1",
            "start": int((now - timedelta(minutes=lookback_minutes)).timestamp() * 1000),
            "end": int(now.timestamp() * 1000),
            "requestType": "scalar",
            "compositeQuery": {"queries": queries},
            "formatOptions": {"formatTableResultForUI": True, "fillGaps": False},
        },
    )


def run_query_case(signoz: types.SigNoz, token: str, now: datetime, case: dict[str, Any]) -> None:
    start_ms = case.get("startMs", int((now - timedelta(seconds=10)).timestamp() * 1000))
    end_ms = case.get("endMs", int(now.timestamp() * 1000))

    if case["requestType"] == "raw":
        query = build_raw_query(
            name=case["name"],
            signal="logs",
            filter_expression=case.get("expression"),
            order=case.get("order") or [build_order_by("timestamp", "desc")],
            limit=case.get("limit", 100),
            step_interval=case.get("stepInterval") or 60,
        )
    else:
        aggregation = case.get("aggregation")
        if aggregation and not isinstance(aggregation, list):
            aggregations = [build_aggregation(aggregation)]
        elif aggregation:
            aggregations = aggregation
        else:
            aggregations = []
        query = build_scalar_query(
            name=case["name"],
            signal="logs",
            aggregations=aggregations,
            group_by=case.get("groupBy"),
            order=case.get("order"),
            limit=case.get("limit", 100),
            filter_expression=case.get("expression"),
            step_interval=case.get("stepInterval") or 60,
        )

    response = make_query_request(
        signoz=signoz,
        token=token,
        start_ms=start_ms,
        end_ms=end_ms,
        queries=[query],
        request_type=case["requestType"],
    )
    assert response.status_code == 200, f"HTTP {response.status_code} for case '{case['name']}': {response.text}"
    assert case["validate"](response), f"Validation failed for case '{case['name']}': {response.json()}"
