import { KnownNavigationKeyDTO } from '@signozhq/noz-client';

import { MetricsApplicationTab } from './types';

export const APPLICATION_SETTINGS = 'Application Settings';

export const ASSISTANT_VIEWS: Record<
	MetricsApplicationTab,
	KnownNavigationKeyDTO
> = {
	[MetricsApplicationTab.OVER_METRICS]: KnownNavigationKeyDTO.overview,
	[MetricsApplicationTab.DB_CALL_METRICS]: KnownNavigationKeyDTO.db_calls,
	[MetricsApplicationTab.EXTERNAL_METRICS]: KnownNavigationKeyDTO.external_calls,
};
