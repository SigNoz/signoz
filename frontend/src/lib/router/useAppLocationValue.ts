import { useLayoutEffect, useState } from 'react';

import { getCurrentLocation, subscribe } from './navigation';
import type { AppLocation } from './types';

/**
 * One value read from the location. The component renders only when that value
 * changes, where `useAppLocation` renders it on every navigation, query-only
 * ones included. `select` has to be a stable reference and return a primitive.
 *
 * Held in state instead of `useSyncExternalStore` so the update joins the
 * router's own render: the sync lane would commit it first, and a component
 * would see the new pathname next to the previous search params.
 */
export function useAppLocationValue<T extends string | boolean | null>(
	select: (location: AppLocation) => T,
): T {
	const [value, setValue] = useState(() => select(getCurrentLocation()));

	useLayoutEffect(() => {
		const read = (): void => setValue(select(getCurrentLocation()));
		read();
		return subscribe(read);
	}, [select]);

	return value;
}
