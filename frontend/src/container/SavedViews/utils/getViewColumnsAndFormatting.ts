import {
	SavedviewtypesSavedViewSpecDTO,
	SavedviewtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { TelemetryFieldKey } from 'api/v5/v5';
import { PANEL_TYPES } from 'constants/queryBuilder';
import {
	defaultAuditLogsSelectedColumns,
	defaultLogsSelectedColumns,
	ensureAuditLogsRequiredColumns,
	defaultTraceSelectedColumns,
	ensureLogsRequiredColumns,
} from 'container/OptionsMenu/constants';
import {
	DEFAULT_PANEL_TYPE,
	ensureAiRequiredColumns,
} from 'container/LLMObservability/Explorer/constants';
import { FontSize, LogViewMode } from 'container/OptionsMenu/types';
import getAiObservabilityLoaderConfig from 'providers/preferences/configs/aiObservabilityLoaderConfig';
import { DEFAULT_LOGS_FORMATTING } from 'providers/preferences/constants';
import { FormattingOptions, Preferences } from 'providers/preferences/types';

function withColumnNames(
	columns: TelemetryFieldKey[] | undefined,
): TelemetryFieldKey[] | null {
	if (!columns) {
		return null;
	}
	return columns.map((column) => ({
		...column,
		name: column.name ?? column.key,
	}));
}

function getViewFormatting(
	spec: SavedviewtypesSavedViewSpecDTO | undefined,
): FormattingOptions {
	return {
		maxLines: spec?.display?.maxLines || DEFAULT_LOGS_FORMATTING.maxLines,
		format:
			(spec?.display?.format as LogViewMode) || DEFAULT_LOGS_FORMATTING.format,
		fontSize:
			(spec?.display?.fontSize as FontSize) || DEFAULT_LOGS_FORMATTING.fontSize,
		version: DEFAULT_LOGS_FORMATTING.version,
	};
}

// The columns and formatting the explorer shows for a saved view, with the
// defaults filled in where the view has none.
export function getViewColumnsAndFormatting(
	spec: SavedviewtypesSavedViewSpecDTO | undefined,
	sourcePage: SavedviewtypesSourceDTO,
): Preferences {
	const selectedFields = spec?.selectedFields as TelemetryFieldKey[] | undefined;

	if (sourcePage === SavedviewtypesSourceDTO.logs) {
		return {
			columns: ensureLogsRequiredColumns(
				withColumnNames(selectedFields) || defaultLogsSelectedColumns,
			),
			formatting: getViewFormatting(spec),
		};
	}
	if (sourcePage === SavedviewtypesSourceDTO.traces) {
		return { columns: selectedFields || defaultTraceSelectedColumns };
	}
	if (sourcePage === SavedviewtypesSourceDTO.audit) {
		return {
			columns: ensureAuditLogsRequiredColumns(
				withColumnNames(selectedFields) || defaultAuditLogsSelectedColumns,
			),
			formatting: getViewFormatting(spec),
		};
	}
	if (sourcePage === SavedviewtypesSourceDTO.ai_observability) {
		const panelType =
			(spec?.panelType as unknown as PANEL_TYPES | undefined) ??
			DEFAULT_PANEL_TYPE;
		return {
			columns: ensureAiRequiredColumns(
				selectedFields ||
					getAiObservabilityLoaderConfig(panelType).default().columns,
				panelType,
			),
			panelType,
		};
	}
	return { columns: [] };
}
