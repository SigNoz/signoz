import { useEffect } from 'react';

import { UseHydrateUrlFromViewKeyArgs } from '../types';
import { useViewToHydrate } from './useViewToHydrate';

export function useHydrateUrlFromViewKey({
	selectView,
}: UseHydrateUrlFromViewKeyArgs): void {
	const { view } = useViewToHydrate();

	useEffect(() => {
		if (view) {
			selectView(view, { shouldSave: false });
		}
	}, [view, selectView]);
}
