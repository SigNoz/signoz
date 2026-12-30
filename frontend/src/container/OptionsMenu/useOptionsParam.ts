import { useCallback } from 'react';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { useAppLocation } from 'lib/router/useAppLocation';
import { buildUrl } from 'lib/urlParams/url';
import { useUrlParts } from 'lib/urlParams/useUrlParts';
import { getUnstableCurrentUrl } from 'utils/getUnstableCurrentUrl';

import { readOptions, writeOptions } from './optionsUrl';
import type { OptionsQuery } from './types';

interface UseOptionsParamReturn {
	hasOptions: boolean;
	setOptions: (options: OptionsQuery) => void;
}

/**
 * The options in the URL. Not `useFragmentState`: the preference loaders read the
 * address bar right after a write, and nuqs would not have written yet.
 */
export function useOptionsParam(): UseOptionsParamReturn {
	const { pathname } = useAppLocation();
	const { safeNavigate } = useSafeNavigate();
	const hasOptions = !!readOptions(useUrlParts());

	const setOptions = useCallback(
		(options: OptionsQuery): void => {
			const url = getUnstableCurrentUrl();
			writeOptions(url, options);
			safeNavigate(buildUrl(pathname, url));
		},
		[pathname, safeNavigate],
	);

	return { hasOptions, setOptions };
}
