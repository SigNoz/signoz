import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { FontSize, LogViewMode } from 'container/OptionsMenu/types';

// Source pages that keep column and formatting preferences.
export const PREFERENCE_SOURCE_PAGES = [
	SavedviewtypesSourceDTO.logs,
	SavedviewtypesSourceDTO.traces,
	SavedviewtypesSourceDTO.ai_observability,
	SavedviewtypesSourceDTO.audit,
] as const;

// The AI observability panels that keep their own columns.
export const AI_OBSERVABILITY_COLUMN_PANELS: PANEL_TYPES[] = [
	PANEL_TYPES.LIST,
	PANEL_TYPES.TRACE,
];

export const DEFAULT_LOGS_FORMATTING: {
	maxLines: number;
	format: LogViewMode;
	fontSize: FontSize;
	version: number;
} = {
	maxLines: 1,
	format: 'table',
	fontSize: FontSize.SMALL,
	version: 1,
};
