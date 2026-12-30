import { useCallback, useMemo } from 'react';
import { getCurrentLocation, navigate } from 'lib/router/navigation';
import { useAppLocation } from 'lib/router/useAppLocation';
import { fromNuqsParams, toNuqsParams } from 'lib/urlParams/fragmentKey';
import { buildUrl, readUrl } from 'lib/urlParams/url';
import type { unstable_AdapterInterface as AdapterInterface } from 'nuqs/adapters/custom';

function getSearchParamsSnapshot(): URLSearchParams {
	return toNuqsParams(readUrl(getCurrentLocation()));
}

export function useNuqsRouterAdapter(): AdapterInterface {
	const { pathname, search, hash } = useAppLocation();

	const searchParams = useMemo(
		() => toNuqsParams(readUrl({ search, hash })),
		[search, hash],
	);

	const updateUrl = useCallback<AdapterInterface['updateUrl']>(
		(params, { history }) => {
			const current = getCurrentLocation();
			// Written on a page the user has already left.
			if (current.pathname !== pathname) {
				return;
			}
			navigate(buildUrl(pathname, fromNuqsParams(params)), {
				replace: history === 'replace',
				state: current.state,
			});
		},
		[pathname],
	);

	return { searchParams, updateUrl, getSearchParamsSnapshot };
}
