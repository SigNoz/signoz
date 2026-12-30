import { MouseEvent, useCallback, useEffect, useMemo, useState } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useCopyToClipboard } from 'react-use';
import { toast } from '@signozhq/ui/toast';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import useUrlQueryData from 'hooks/useUrlQueryData';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';
import { getAbsoluteUrl } from 'utils/basePath';
import { buildUrl } from 'lib/urlParams/url';
import { getUnstableCurrentUrl } from 'utils/getUnstableCurrentUrl';

import { HIGHLIGHTED_DELAY } from './configs';
import { UseCopyLogLink } from './types';

export const useCopyLogLink = (logId?: string): UseCopyLogLink => {
	const { pathname } = useAppLocation();
	const [, setCopy] = useCopyToClipboard();

	const { safeNavigate } = useSafeNavigate();

	const { queryData: activeLogId } = useUrlQueryData<string | null>(
		QueryParams.activeLogId,
		null,
	);

	const { minTime, maxTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const isActiveLog = useMemo(() => activeLogId === logId, [activeLogId, logId]);
	const [isHighlighted, setIsHighlighted] = useState<boolean>(isActiveLog);

	const isLogsExplorerPage = useMemo(
		() => pathname === ROUTES.LOGS_EXPLORER,
		[pathname],
	);

	const onLogCopy = useCallback(
		(event?: MouseEvent<HTMLElement>): void => {
			if (!logId) {
				return;
			}

			event?.preventDefault();
			event?.stopPropagation();

			const url = getUnstableCurrentUrl();
			url.query.delete(QueryParams.activeLogId);
			url.query.delete(QueryParams.relativeTime);

			url.query.set(QueryParams.activeLogId, `"${logId}"`);
			url.query.set(QueryParams.startTime, minTime?.toString() || '');
			url.query.set(QueryParams.endTime, maxTime?.toString() || '');

			const link = getAbsoluteUrl(buildUrl(pathname, url));

			setCopy(link);

			toast.success('Copied to clipboard', { position: 'bottom-right' });
		},
		[logId, minTime, maxTime, pathname, setCopy],
	);

	const onClearActiveLog = useCallback(() => {
		const url = getUnstableCurrentUrl();
		url.query.delete(QueryParams.activeLogId);
		safeNavigate(buildUrl(pathname, url));
	}, [pathname, safeNavigate]);

	useEffect(() => {
		if (!isActiveLog) {
			return;
		}

		const timer = setTimeout(() => setIsHighlighted(false), HIGHLIGHTED_DELAY);

		return (): void => {
			clearTimeout(timer);
		};
	}, [isActiveLog]);

	return {
		isHighlighted,
		isLogsExplorerPage,
		activeLogId,
		onLogCopy,
		onClearActiveLog,
	};
};
