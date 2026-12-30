import { useMemo } from 'react';
import { useAppLocation } from 'lib/router/useAppLocation';
import type { UrlParts } from 'lib/urlParams/types';
import { readUrl } from 'lib/urlParams/url';

/** The params of the last render. Don't change them: `readUrl` gives a copy. */
export function useUrlParts(): UrlParts {
	const { search, hash } = useAppLocation();

	return useMemo(() => readUrl({ search, hash }), [search, hash]);
}
