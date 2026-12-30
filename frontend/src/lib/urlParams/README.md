# URL params

Keeps state in the query (`?a=1`) or in the fragment (`#a=1`) of the URL.

## Query or fragment

The caller decides, one param at a time. There is no list of fragment keys.

Use the fragment for a param that can get long, such as a query or a list of columns. The browser never sends it, so it can't hit a proxy's header limit (8 KB on many of them). Use the query for the rest, and for anything the server reads.

`?a=1` and `#a=1` are two different params.

## Hold state in the URL

```ts
import { useFragmentState } from 'lib/urlParams/useFragmentState';
import { parseAsInteger, useQueryState } from 'nuqs';

const [page, setPage] = useQueryState('page', parseAsInteger); // ?page=2
const [zoom, setZoom] = useFragmentState('zoom', parseAsInteger); // #zoom=2
```

Both take the same options. Writes made together reach the URL together.

nuqs writes up to 50 ms after the setter runs. When other code reads the address bar right after, write with `buildUrl` and `safeNavigate` instead, as `container/OptionsMenu/useOptionsParam` does.

## Build a link

```ts
import { buildUrl, emptyUrl } from 'lib/urlParams/url';
import { getUnstableCurrentUrl } from 'utils/getUnstableCurrentUrl';

// The page the user is on, with one param changed
const url = getUnstableCurrentUrl();
url.query.set('page', '1');
safeNavigate(buildUrl(pathname, url));

// Another page, with nothing carried over
const link = emptyUrl();
link.fragment.set('zoom', '2');
safeNavigate(buildUrl(ROUTES.LOGS_EXPLORER, link));
```

To read params while rendering, use `useUrlParts`.

Never build the URL of the current page by hand. `${pathname}?${params}` and `navigate({ search })` have no fragment, so they drop every param kept there. nuqs' `createSerializer` breaks a string that already has a fragment, and `&a=1` added to the end of a link lands in the fragment.

## The query builder's query

`lib/compositeQuery/serializer` works on both parts of the URL, and its adapter picks the part:

- `adapters/hash` writes `#compositeQuery=`. It comes first in `ADAPTERS`, so it writes every new link.
- `adapters/json` reads `?compositeQuery=`, the form of older links. The next write moves the query to the fragment.

Use `serialize`, `applySerializedParams` and `deserialize`, and never look for the `compositeQuery` key yourself.

`serialize` returns both parts, not a string. TypeScript accepts `` `${serialize(query)}` `` and it prints `[object Object]`, so pass the result to `buildUrl`.

## Move a param to the fragment

1. Find every place that rebuilds the URL of a page that has the param, and use `getUnstableCurrentUrl` and `buildUrl` there.
2. Write the param with `useFragmentState`, or `url.fragment` in a link.
3. Keep reading it from the query when the fragment doesn't have it. Saved links, alert emails and bookmarks still hold the old form.
4. Remove the old form on the first write, so a URL never holds two values.

## How it works with the router

`NuqsAdapter` makes nuqs write through the router, so `useAppLocation` always sees a nuqs write.

- nuqs groups its writes, so several setters make one URL change.
- A navigation on the same page keeps the writes still waiting. If both set the same param, the nuqs value wins.
- A navigation to another page drops them.

nuqs holds a flat list of params, so inside it a fragment param has a `#` before its key. `fragmentKey.ts` adds and removes it; nothing else should.

The adapter uses `unstable_createAdapterProvider`, and `keepQueuedWritesOnSamePage` relies on how nuqs patches `history`. Run the tests in this folder when you upgrade nuqs.
