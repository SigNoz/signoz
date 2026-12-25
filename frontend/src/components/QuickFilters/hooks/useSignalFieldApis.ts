import { useMemo } from 'react';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';
import { useAppTimeRange } from 'store/globalTime/appTimeHooks';

import { QuickFilterCheckboxUseFieldApis } from '../types';

export function useSignalFieldApis(): QuickFilterCheckboxUseFieldApis {
	const { minTime, maxTime } = useAppTimeRange();

	return useMemo(
		() => ({
			startUnixMilli: Math.floor(minTime / NANO_SECOND_MULTIPLIER),
			endUnixMilli: Math.floor(maxTime / NANO_SECOND_MULTIPLIER),
			existingQuery: null,
		}),
		[minTime, maxTime],
	);
}
