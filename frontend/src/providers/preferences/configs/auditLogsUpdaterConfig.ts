import { Dispatch, SetStateAction } from 'react';
import getLocalStorageKey from 'api/browser/localstorage/get';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { TelemetryFieldKey } from 'api/v5/v5';
import { LOCALSTORAGE } from 'constants/localStorage';
import {
	defaultOptionsQuery,
	ensureAuditLogsRequiredColumns,
} from 'container/OptionsMenu/constants';
import { OptionsQuery } from 'container/OptionsMenu/types';

import { DEFAULT_LOGS_FORMATTING } from '../constants';
import { FormattingOptions, PreferenceMode, Preferences } from '../types';

const getAuditLogsUpdaterConfig = (
	preferences: Preferences | null,
	redirectWithOptionsData: (options: OptionsQuery) => void,
	setSavedViewPreferences: Dispatch<SetStateAction<Preferences | null>>,
): {
	updateColumns: (newColumns: TelemetryFieldKey[], mode: PreferenceMode) => void;
	updateFormatting: (
		newFormatting: FormattingOptions,
		mode: PreferenceMode,
	) => void;
} => ({
	updateColumns: (
		newColumns: TelemetryFieldKey[],
		mode: PreferenceMode,
	): void => {
		const guardedColumns = ensureAuditLogsRequiredColumns(newColumns);
		if (mode === PreferenceMode.SAVED_VIEW) {
			setSavedViewPreferences((prev) => {
				if (!prev) {
					return {
						columns: guardedColumns,
						formatting: DEFAULT_LOGS_FORMATTING,
					};
				}

				return {
					...prev,
					columns: guardedColumns,
				};
			});
		}

		if (mode === PreferenceMode.DIRECT) {
			// just need to update the columns see for remove props
			redirectWithOptionsData({
				...defaultOptionsQuery,
				...preferences?.formatting,
				selectColumns: guardedColumns,
			});

			const local = JSON.parse(
				getLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS) || '{}',
			);
			local.selectColumns = guardedColumns;
			setLocalStorageKey(
				LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS,
				JSON.stringify(local),
			);
		}
	},
	updateFormatting: (
		newFormatting: FormattingOptions,
		mode: PreferenceMode,
	): void => {
		if (mode === PreferenceMode.SAVED_VIEW) {
			setSavedViewPreferences((prev) => {
				if (!prev) {
					return { columns: [], formatting: newFormatting };
				}
				return {
					...prev,
					formatting: newFormatting,
				};
			});
		}

		if (mode === PreferenceMode.DIRECT) {
			redirectWithOptionsData({
				...defaultOptionsQuery,
				...preferences?.formatting,
				...newFormatting,
			});

			const local = JSON.parse(
				getLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS) || '{}',
			);
			Object.assign(local, newFormatting);
			setLocalStorageKey(
				LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS,
				JSON.stringify(local),
			);
		}
	},
});

export default getAuditLogsUpdaterConfig;
