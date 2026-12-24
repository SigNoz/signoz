import { refreshIntervalOptions } from 'container/TopNav/AutoRefreshV2/constants';

export const intervalMsOf = (key: string): number =>
	refreshIntervalOptions.find((option) => option.key === key)?.value ?? 0;
