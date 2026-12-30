# urlParams

Reads and writes URL params. The layer picks the query or the fragment, and each param's format, so callers pass and get real values.

## Read

```ts
import { hasParam, readParam } from 'lib/urlParams/readParams';

const query = readParam(QueryParams.compositeQuery); // null if missing or broken
const isPresent = hasParam(QueryParams.compositeQuery); // true even if broken
```

Both read the browser's URL unless given a location. A component that must re-render on URL changes passes the router's:

```ts
const location = useAppLocation();
const query = useMemo(
	() => readParam(QueryParams.compositeQuery, location),
	[location],
);
```

Elsewhere, leave it out: nuqs updates the address bar without telling the router.

To compare whole URLs, `getMergedSearchParams()` returns the query and fragment params together, as the URL holds them.

## Write

```ts
import { buildFreshUrl, buildUrlKeepingParams } from 'lib/urlParams/buildUrl';

// Only these params.
buildFreshUrl(ROUTES.LOGS_EXPLORER, { [QueryParams.compositeQuery]: query });

// The current params, with these changed.
buildUrlKeepingParams({ [QueryParams.tab]: tab ?? null });
```

- `null` removes a param. `undefined`, or leaving it out, keeps the current value.
- `buildUrlKeepingParams` also takes `{ pathname, location }`.
- Both return an app path. Pass it to `safeNavigate` or `<Link to>` as is, to `openInNewTab` for a new tab, and through `getAbsoluteUrl` to copy it.

## Add a param

1. Add its name to `QueryParams`.
2. Plain text needs nothing else. Otherwise add its type to `ParamValueMap` (`types.ts`) and its format to `PARAM_FORMATS` (`constants.ts`).

| Format | For |
| --- | --- |
| `Json` | Objects, arrays, numbers. Also reads values encoded twice |
| `Base64Json` | JSON in base64 |
| `String` | Text that may be wrapped in quotes. Written quoted |
| `CompositeQuery` | The query builder's query, through `lib/compositeQuery` |

A new format is an adapter in `adapters/` and an entry in `registry.ts`.

Names starting with `orderBy_` or ending in `_order_by` or `_expanded` are read as JSON, though their type says `string`. nuqs writes them, so leave them to nuqs.

## Fragment

A param listed in `FRAGMENT_PARAMS` lives after `#`, in the same `key=value` format as the query. The list is empty today.

- It is read only from the fragment.
- Writing it leaves any copy in the query, which reads ignore.
- A param that nuqs writes can't be listed, as nuqs only writes the query.
- An anchor such as `#section` is kept until a fragment param is written.

## Old links

`migrateUrl(source)` rewrites a link to the latest format and returns `{ target, changed }`. It moves params to their right place and re-encodes old values. Nothing calls it yet. It will be called when the app mounts.
