import type { AppLocation } from './types';
import { useAppLocationValue } from './useAppLocationValue';

const selectPathname = ({ pathname }: AppLocation): string => pathname;

/** The pathname, without rendering the component when only the query changes. */
export function useAppPathname(): string {
	return useAppLocationValue(selectPathname);
}
