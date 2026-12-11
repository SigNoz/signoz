import {
	TelemetrytypesSignalDTO,
	TelemetrytypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';

import { QuickFiltersSource } from './types';

export const QUICK_FILTER_SOURCE_TO_SIGNAL: Record<
	QuickFiltersSource,
	TelemetrytypesSignalDTO
> = {
	[QuickFiltersSource.LOGS_EXPLORER]: TelemetrytypesSignalDTO.logs,
	[QuickFiltersSource.TRACES_EXPLORER]: TelemetrytypesSignalDTO.traces,
	[QuickFiltersSource.EXCEPTIONS]: TelemetrytypesSignalDTO.traces,
	[QuickFiltersSource.API_MONITORING]: TelemetrytypesSignalDTO.traces,
	[QuickFiltersSource.AI_OBSERVABILITY]: TelemetrytypesSignalDTO.traces,
	[QuickFiltersSource.METER_EXPLORER]: TelemetrytypesSignalDTO.metrics,
	[QuickFiltersSource.INFRA_MONITORING]: TelemetrytypesSignalDTO.metrics,
	[QuickFiltersSource.AUDIT_LOGS]: TelemetrytypesSignalDTO.logs,
};

export const QUICK_FILTER_SOURCE_TO_SOURCE: Record<
	QuickFiltersSource,
	TelemetrytypesSourceDTO | undefined
> = {
	[QuickFiltersSource.LOGS_EXPLORER]: undefined,
	[QuickFiltersSource.TRACES_EXPLORER]: undefined,
	[QuickFiltersSource.EXCEPTIONS]: undefined,
	[QuickFiltersSource.API_MONITORING]: undefined,
	[QuickFiltersSource.AI_OBSERVABILITY]: undefined,
	[QuickFiltersSource.METER_EXPLORER]: TelemetrytypesSourceDTO.meter,
	[QuickFiltersSource.INFRA_MONITORING]: undefined,
	[QuickFiltersSource.AUDIT_LOGS]: TelemetrytypesSourceDTO.audit,
};
