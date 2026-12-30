import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { withBasePath } from 'utils/basePath';
import { getUnstableCurrentSearchParams } from 'utils/getUnstableCurrentSearchParams';

import {
	areUrlsEffectivelySame,
	isDefaultNavigation,
} from './useSafeNavigate.utils';

interface NavigateOptions {
	replace?: boolean;
	state?: unknown;
	newTab?: boolean;
}

interface SafeNavigateParams {
	pathname?: string;
	search?: string;
	hash?: string;
}

interface UseSafeNavigateProps {
	preventSameUrlNavigation?: boolean;
}

export const useSafeNavigate = (
	{ preventSameUrlNavigation }: UseSafeNavigateProps = {
		preventSameUrlNavigation: true,
	},
): {
	safeNavigate: (
		to: string | SafeNavigateParams,
		options?: NavigateOptions,
	) => void;
} => {
	const navigate = useNavigate();
	const location = useLocation();

	const safeNavigate = useCallback(
		// eslint-disable-next-line sonarjs/cognitive-complexity
		(to: string | SafeNavigateParams, options?: NavigateOptions) => {
			// oxlint-disable-next-line signoz/no-raw-absolute-path
			const base = window.location.origin;
			const currentUrl = new URL(
				`${location.pathname}${location.search}${location.hash}`,
				base,
			);
			// The address bar can be ahead of the location this render holds.
			const publishedUrl = new URL(
				`${location.pathname}?${getUnstableCurrentSearchParams().toString()}${window.location.hash}`,
				base,
			);

			let targetUrl: URL;

			if (typeof to === 'string') {
				targetUrl = new URL(to, base);
			} else {
				targetUrl = new URL(
					`${to.pathname || location.pathname}${to.search || ''}${to.hash || ''}`,
					base,
				);
			}

			const shouldOpenInNewTab = options?.newTab;

			if (shouldOpenInNewTab) {
				const targetPath =
					typeof to === 'string'
						? to
						: `${to.pathname || location.pathname}${to.search || ''}${to.hash || ''}`;
				window.open(withBasePath(targetPath), '_blank');
				return;
			}

			const urlsAreSame =
				areUrlsEffectivelySame(currentUrl, targetUrl) ||
				areUrlsEffectivelySame(publishedUrl, targetUrl);
			const isDefaultParamsNavigation = isDefaultNavigation(currentUrl, targetUrl);

			if (preventSameUrlNavigation && urlsAreSame) {
				return;
			}

			const navigationOptions = {
				...options,
				replace: options?.replace ?? isDefaultParamsNavigation,
			};

			if (typeof to === 'string') {
				void navigate(to, navigationOptions);
			} else {
				void navigate(
					{
						pathname: to.pathname || location.pathname,
						search: to.search,
						hash: to.hash,
					},
					navigationOptions,
				);
			}
		},
		[
			navigate,
			location.pathname,
			location.search,
			location.hash,
			preventSameUrlNavigation,
		],
	);

	return { safeNavigate };
};
