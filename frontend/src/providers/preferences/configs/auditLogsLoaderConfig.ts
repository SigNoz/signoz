import getLocalStorageKey from 'api/browser/localstorage/get';
import { TelemetryFieldKey } from 'api/v5/v5';
import { LOCALSTORAGE } from 'constants/localStorage';
import { defaultAuditLogsSelectedColumns } from 'container/OptionsMenu/constants';
import { FontSize } from 'container/OptionsMenu/types';

import { FormattingOptions } from '../types';

type AuditLogsPreferences = {
	columns: TelemetryFieldKey[];
	formatting: FormattingOptions;
};

const toPreferences = (options: {
	selectColumns?: TelemetryFieldKey[];
	maxLines?: number;
	format?: FormattingOptions['format'];
	fontSize?: FormattingOptions['fontSize'];
	version?: number;
}): AuditLogsPreferences => ({
	columns: options.selectColumns ?? [],
	formatting: {
		maxLines: options.maxLines ?? 1,
		format: options.format ?? 'table',
		fontSize: options.fontSize ?? FontSize.SMALL,
		version: options.version ?? 1,
	},
});

const auditLogsLoaders = {
	local: (): AuditLogsPreferences => {
		const local = getLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS);
		if (local) {
			try {
				return toPreferences(JSON.parse(local));
				// eslint-disable-next-line no-empty
			} catch {}
		}
		return { columns: [], formatting: undefined } as any;
	},
	url: (): AuditLogsPreferences => {
		const urlParams = new URLSearchParams(window.location.search);
		try {
			return toPreferences(JSON.parse(urlParams.get('options') || '{}'));
			// eslint-disable-next-line no-empty
		} catch {}
		return { columns: [], formatting: undefined } as any;
	},
	default: (): AuditLogsPreferences => ({
		columns: defaultAuditLogsSelectedColumns,
		formatting: {
			maxLines: 1,
			format: 'table',
			fontSize: FontSize.SMALL,
			version: 1,
		},
	}),
	priority: ['local', 'url', 'default'] as const,
};

export default auditLogsLoaders;
