import getLocalStorageKey from 'api/browser/localstorage/get';
import { TelemetryFieldKey } from 'api/v5/v5';
import { LOCALSTORAGE } from 'constants/localStorage';
import { defaultAuditLogsSelectedColumns } from 'container/OptionsMenu/constants';
import { readOptions } from 'container/OptionsMenu/optionsUrl';
import { readUrl } from 'lib/urlParams/url';

import { DEFAULT_LOGS_FORMATTING } from '../constants';
import { FormattingOptions } from '../types';
import { isAuditLogsRoute } from '../utils';

type AuditLogsPreferences = {
	columns: TelemetryFieldKey[];
	formatting: FormattingOptions;
};

type PartialAuditLogsPreferences = {
	columns: TelemetryFieldKey[];
	formatting?: FormattingOptions;
};

const EMPTY_PREFERENCES: PartialAuditLogsPreferences = { columns: [] };

const toPreferences = (options: {
	selectColumns?: TelemetryFieldKey[];
	maxLines?: number;
	format?: FormattingOptions['format'];
	fontSize?: FormattingOptions['fontSize'];
	version?: number;
}): AuditLogsPreferences => ({
	columns: options.selectColumns ?? [],
	formatting: {
		maxLines: options.maxLines ?? DEFAULT_LOGS_FORMATTING.maxLines,
		format: options.format ?? DEFAULT_LOGS_FORMATTING.format,
		fontSize: options.fontSize ?? DEFAULT_LOGS_FORMATTING.fontSize,
		version: options.version ?? DEFAULT_LOGS_FORMATTING.version,
	},
});

const auditLogsLoaders = {
	local: (): PartialAuditLogsPreferences => {
		const local = getLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS);
		if (local) {
			try {
				return toPreferences(JSON.parse(local));
				// eslint-disable-next-line no-empty
			} catch {}
		}
		return EMPTY_PREFERENCES;
	},
	url: (): PartialAuditLogsPreferences => {
		if (!isAuditLogsRoute()) {
			return EMPTY_PREFERENCES;
		}
		const urlOptions = readOptions(readUrl(window.location));
		try {
			return toPreferences(JSON.parse(urlOptions || '{}'));
			// eslint-disable-next-line no-empty
		} catch {}
		return EMPTY_PREFERENCES;
	},
	default: (): AuditLogsPreferences => ({
		columns: defaultAuditLogsSelectedColumns,
		formatting: DEFAULT_LOGS_FORMATTING,
	}),
	priority: ['local', 'url', 'default'] as const,
};

export default auditLogsLoaders;
