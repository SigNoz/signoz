import {
	KnownDataViewKeyDTO,
	KnownNavigationKeyDTO,
} from '@signozhq/noz-client';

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

export const ASSISTANT_DATA_VIEWS: Record<
	MetricsApplicationTab,
	KnownDataViewKeyDTO
> = {
	[MetricsApplicationTab.OVER_METRICS]: KnownDataViewKeyDTO.service_overview,
	[MetricsApplicationTab.DB_CALL_METRICS]: KnownDataViewKeyDTO.service_db_calls,
	[MetricsApplicationTab.EXTERNAL_METRICS]:
		KnownDataViewKeyDTO.service_external_calls,
};
