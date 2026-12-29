# Semantic convention families

OpenTelemetry renames attributes and metrics between versions of the semantic conventions. `deployment.environment` became `deployment.environment.name`. Data arrives under the old name, the current name, or both, for as long as users upgrade their SDKs. A query on one name must not miss the data that is stored under the other name.

A semantic convention family is one field that has more than one name. This document explains how SigNoz reads a family, and how to enable one.

Terms used below:

- **Family**: one field with all its names.
- **Current name**: the name in the newest semantic convention version.
- **Old name**: a name that the current name replaced.
- **Member**: any name of the family, current or old.

## How does it work?

There are four parts:

1. **The family list** (`pkg/semconv`) - which names form a family. It is generated code.
2. **Two feature flags** (`pkg/flagger/registry.go`) - whether an org reads families at all.
3. **Query resolution** (`pkg/querybuilder`) - how a key in a query becomes SQL that reads all members.
4. **The collector** ([signoz-otel-collector](https://github.com/SigNoz/signoz-otel-collector)) - how derived telemetry, such as span metrics, picks the value.

### The family list

The generator `scripts/semconv` reads two files and writes `pkg/semconv/families_gen.go`:

- `scripts/semconv/schema-<version>.yaml` is a copy of the OpenTelemetry schema file. It holds the `rename_attributes` and `rename_metrics` changes of each version. The generator follows the renames through the versions, so a name that was renamed two times gives one family with two old names. The old names are in order, the most recent first. A rename that the file does not have must be declared in the overlay with `old`.
- `scripts/semconv/overlay.yaml` is our policy. `default_enabled: false` keeps every family from the schema off. A family is in the generated list only when the overlay sets `enabled: true` for it.

```yaml
families:
  deployment.environment.name:
    enabled: true
    signals: [traces, logs, metrics]
    contexts: [resource, attribute]
```

The overlay keys for one family:

| Key | Use |
| --- | --- |
| `enabled` | Puts the family in the generated list. |
| `kind` | `attribute` (default) or `metric` for a metric name family. |
| `signals`, `contexts` | Where the family applies. Without the key, the family applies everywhere. |
| `old` | Replaces the old names from the schema. Required for a rename that the schema file does not have. |
| `add_old`, `exclude_old` | Adds or removes single old names. |
| `add_signals`, `add_contexts` | Add a signal or a context to the family and to each member. |
| `apply_to_metrics` | Replaces the list of metrics that the rename applies to. |
| `add_apply_to_metrics` | Adds metrics to that list. |
| `value_map` | Old value to current value. The generator rejects it today. See [Known gaps](#known-gaps). |

Regenerate after any change, and commit the result:

```bash
make semconv-generate   # writes the Go and TypeScript files
make semconv-check      # fails if the generated files are stale; CI runs it
```

The generator also writes `frontend/src/constants/generated/semconvFamilies.gen.ts`.

`pkg/semconv` answers two questions: `Members(kind, selector)` returns the current name and then the old names, and `Current(kind, selector)` returns the current name. A name that is in no enabled family comes back as it is. A name that two enabled families admit also comes back as it is, because the choice would be a guess.

### The feature flags

| Flag | Reads |
| --- | --- |
| `resolve_semconv_families` | Attribute families, on traces, logs and metrics labels. |
| `resolve_semconv_metric_families` | Metric name families. |

Both are off by default. Each is one boolean for the org. See [Flagger](flagger.md) for how to set a flag.

In the Query Range v5 path, a family is read only when both layers allow it: the overlay compiled it into the list, and the flag is on for the org. **There is no switch for a single family at run time.** When a release adds a family to the list, every org with the flag on reads that family from that release. Treat an overlay change as a behaviour change for those orgs.

Metric names have their own flag for two reasons:

- A source can send the old and the current metric name at the same time. A query that reads both names then counts that source two times. Attribute families do not have this problem, because a row has one merged value.
- An old metric name can also come from a different receiver with a different unit. The two names are then not the same measurement.

One exception to the two layers: the legacy metric query builders in `pkg/query-service` call `semconv.Current` with no flag. See [What does not resolve](#what-does-not-resolve).

### Query resolution

Families use the layers that [Query Range v5](../query-range.md) describes. No statement builder writes a family expression itself.

1. **Fetch the keys of all members.** Before a builder asks the metadata store for keys, it calls `querybuilder.ExpandKeySelectorsForFamilies`. A selector for `deployment.environment` then also fetches `deployment.environment.name`.
2. **Group the keys.** `querybuilder.Resolve` groups the metadata keys of one family into one `telemetrytypes.LogicalField` with several members, current name first.
3. **Merge the reads.** `querybuilder.LogicalRead` asks the storage for the read of each member and merges them. In this path it is the only place that builds a family expression.

For a string field the merged read takes the first member that has a non-empty value. This is the condition in the resource filter sub-query, with the other conditions removed:

```sql
COALESCE(
  NULLIF(simpleJSONExtractString(labels, 'deployment.environment.name'), ''),
  NULLIF(simpleJSONExtractString(labels, 'deployment.environment'), ''),
  ''
) = ?
```

Rules that follow from this design:

- **The current name wins.** When a row has both names with different values, the row reads the value of the current name.
- **The result does not depend on the name in the query.** A filter on the old name and a filter on the current name return the same rows.
- **The response keeps the name from the request.** A group by on `deployment.environment` returns a column with that name.
- **A row without any member behaves as before.** The last `''` keeps such a row in the result of `!=`, `NOT IN`, `NOT LIKE` and `NOT CONTAINS`. `EXISTS` is true when any member exists.
- **Only keys that metadata reports take part.** If metadata has only the old name for a metric, the query reads only the old name. A family never adds a column that has no data.
- **Only string keys in the `resource` or `attribute` context group.** A member with another data type or context becomes a field of its own next to the family. The key is then ambiguous, and a filter on it gets the ambiguity warning.

Example. Four services send these resource attributes:

| Service | `deployment.environment` | `deployment.environment.name` |
| --- | --- | --- |
| `old` | `production` | |
| `new` | | `production` |
| `both` | `production` | `staging` |
| `neither` | | |

With the flag on, these filters return the same services for either name:

| Filter | Services |
| --- | --- |
| `= 'production'` | `old`, `new` |
| `= 'staging'` | `both` |
| `!= 'production'` | `both`, `neither` |
| `!= 'production' AND EXISTS` | `both` |
| `EXISTS` | `old`, `new`, `both` |
| `NOT EXISTS` | `neither` |

With the flag off, `deployment.environment.name = 'production'` returns only `new`.

Note the `both` row. Before the flag, `deployment.environment = 'production'` matched it. With the flag on it does not, because the current name has `staging`. An alert or a dashboard that filters on the old value stops matching such a service, and nothing reports it.

### Suggestions

- Key suggestions stay literal. Both names appear when both have data.
- Value suggestions merge. The values of `deployment.environment` include the values that exist only under `deployment.environment.name`.

### Metrics

- A label family uses the same merge over the `labels` JSON.
- The span metrics processor writes resource attributes with a `resource_` prefix. `querybuilder.MetricLabelSpellings` adds the prefixed names for those metrics. The set `spanMetrics` in `pkg/querybuilder/metric_spellings.go` is a copy of the collector list and must match it.
- A metric name family reads `metric_name IN (current, old)` when `resolve_semconv_metric_families` is on.

### What does not resolve

- PromQL queries and ClickHouse SQL queries. The text runs as written.
- A field inside a log body.
- Legacy code in `pkg/query-service` does not use the layers above.

### The collector

The collector has its own list in `internal/common/semconvfamilies`. It is written by hand, it is longer than the SigNoz list, and it has no flag. It decides the value that the collector writes when it derives telemetry:

- the dimensions of the span metrics,
- the calculated columns of the traces table,
- the `env` column of the metrics tables,
- the metering dimensions.

The rule is the same: the first member with a non-empty value, current name first. A collector release changes those values for every user, with or without the SigNoz flags.

## How to enable a family?

### 1. Check that the family is safe to merge

Each statement must be true before you enable the family.

- **The values mean the same under every name.** `db.system` became `db.system.name`, and the values changed too (`mssql` became `microsoft.sql_server`). A merge of the names alone matches half of the history. Such a family needs a value map, which is not read yet.
- **The value is a string.** Only string members group. A numeric or boolean family needs a different expression for a row without the key.
- **It is an attribute, not a metric name.** A metric name family counts a source two times when the source sends both names. It also changes the legacy metric queries with no flag.
- **No source sends two names with different values, or the affected users know.** The current name wins, so a filter on the old value stops matching that source. Look at stored data and at saved alerts and dashboards before the release.
- **The collector list agrees.** If the collector derives a column or a label from the family, its list must have the same members in the same order.

### 2. Enable it in the overlay

Add the family to `scripts/semconv/overlay.yaml` with `enabled: true`. Set `signals` and `contexts` to where it applies. Leave a comment when the family stays off for a reason, as `db.system.name` does.

### 3. Regenerate

```bash
make semconv-generate
```

Commit `pkg/semconv/families_gen.go` and the TypeScript file.

### 4. Extend the tests

The fixture `tests/fixtures/semconvfamilies.py` is fixed to the environment names today. Add the new family there, so the matrix in `tests/integration/tests/semconvfamilies/` runs for it. See [Tests](#tests).

### 5. Release

The family is on for every org with the flag on from the release that contains the change.

## How to add family support to a new query path?

A query path reads families when it does two things:

1. It expands the key selectors before it fetches metadata:

```go
keySelectors = querybuilder.ExpandKeySelectorsForFamilies(ctx, orgID, b.fl, keySelectors)
keys, _, err := b.metadataStore.GetKeysMulti(ctx, orgID, keySelectors)
```

2. It builds conditions and columns through the generic layer (`querybuilder.NewQueryInfo`, the filter visitor, `ResolveColumn`). `NewQueryInfo` evaluates the flag one time for the query.

A path that skips step 1 stays literal: it reads only the name in the query. That is safe, but the user sees two different answers in two places. Do not write a `COALESCE` over member names in a statement builder.

## Tests

- `scripts/semconv/generate_test.go` covers the generator: rename chains, scopes, overlay keys.
- `pkg/semconv/semconv_test.go` covers `Members` and `Current`.
- `family_test.go` files in `pkg/statementbuilder/*` and `pkg/telemetryschema/tracestelemetryschema` assert the full SQL of a family filter and group by.
- `tests/integration/tests/semconvfamilies/` runs the queries on ClickHouse. `01_family_matrix.py` runs each operator for each requested name and context. `02_metric_families.py` covers labels, span metrics and metric names. `03_exceptions.py` covers the Exceptions page filters.

The integration suite starts its own SigNoz instances with the flags on, so pass `--rebuild` on the suite run to pick up backend changes:

```bash
uv run pytest --basetemp=./tmp/ -vv --reuse --rebuild integration/tests/semconvfamilies/
```

See [Integration tests](../tests/integration.md) for the setup.

## Known gaps

- **Value maps.** `LogicalField.ValueMaps` and the overlay key `value_map` exist, but the generator rejects a family that has one. A family whose values changed with the name cannot be enabled yet.
- **Numeric and boolean families.** A numeric map reads `0` for an absent key, and the merged read ends in `NULL`. This must change before such a family is enabled.
- **Metric name families.** A source that sends both names is counted two times. `resolve_semconv_metric_families` stays off until one source is counted one time.
- **Cache key.** The flag is not part of `builderQuery.Fingerprint()`. After a flag change, cached results from before the change stay until they expire.
- **Two lists.** The collector list and the `spanMetrics` set are kept by hand. Nothing checks them against `families_gen.go`.
