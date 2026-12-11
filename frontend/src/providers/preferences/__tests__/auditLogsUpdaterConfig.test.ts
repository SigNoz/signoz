import { Dispatch, SetStateAction } from 'react';
import getLocalStorageKey from 'api/browser/localstorage/get';
import removeLocalStorageKey from 'api/browser/localstorage/remove';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { TelemetryFieldKey } from 'api/v5/v5';
import { LOCALSTORAGE } from 'constants/localStorage';
import {
	defaultAuditLogsSelectedColumns,
	defaultOptionsQuery,
} from 'container/OptionsMenu/constants';
import { FontSize, OptionsQuery } from 'container/OptionsMenu/types';

import getAuditLogsUpdaterConfig from '../configs/auditLogsUpdaterConfig';
import { DEFAULT_LOGS_FORMATTING } from '../constants';
import { FormattingOptions, PreferenceMode, Preferences } from '../types';

type SetSavedViewPreferences = Dispatch<SetStateAction<Preferences | null>>;

const requiredColumn = (name: string): TelemetryFieldKey =>
	defaultAuditLogsSelectedColumns.find(
		(c) => c.name === name,
	) as TelemetryFieldKey;
const timestamp = requiredColumn('timestamp');
const body = requiredColumn('body');

const resourceKind: TelemetryFieldKey = {
	name: 'signoz.resource.kind',
	signal: 'logs',
	fieldContext: 'resource',
	fieldDataType: 'string',
};

const formatting: FormattingOptions = {
	maxLines: 2,
	format: 'list',
	fontSize: FontSize.MEDIUM,
	version: 1,
};

const preferences: Preferences = { columns: [], formatting };

const readStored = (): Record<string, unknown> =>
	JSON.parse(getLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS) || '{}');

function setup(): {
	updater: ReturnType<typeof getAuditLogsUpdaterConfig>;
	redirectWithOptionsData: jest.MockedFunction<(options: OptionsQuery) => void>;
	setSavedViewPreferences: jest.MockedFunction<SetSavedViewPreferences>;
	applySavedViewUpdate: (prev: Preferences | null) => Preferences | null;
} {
	const redirectWithOptionsData = jest.fn() as jest.MockedFunction<
		(options: OptionsQuery) => void
	>;
	const setSavedViewPreferences =
		jest.fn() as jest.MockedFunction<SetSavedViewPreferences>;
	const updater = getAuditLogsUpdaterConfig(
		preferences,
		redirectWithOptionsData,
		setSavedViewPreferences,
	);
	const applySavedViewUpdate = (
		prev: Preferences | null,
	): Preferences | null => {
		const update = setSavedViewPreferences.mock.lastCall?.[0];
		return typeof update === 'function' ? update(prev) : (update ?? null);
	};
	return {
		updater,
		redirectWithOptionsData,
		setSavedViewPreferences,
		applySavedViewUpdate,
	};
}

describe('auditLogsUpdaterConfig', () => {
	afterEach(() => {
		removeLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS);
	});

	describe('updateColumns', () => {
		it('writes the columns to the url and localStorage, keeping the required ones', () => {
			setLocalStorageKey(
				LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS,
				JSON.stringify({ maxLines: 2 }),
			);
			const { updater, redirectWithOptionsData, setSavedViewPreferences } =
				setup();

			updater.updateColumns([resourceKind], PreferenceMode.DIRECT);

			const guarded = [timestamp, body, resourceKind];
			expect(redirectWithOptionsData).toHaveBeenCalledWith({
				...defaultOptionsQuery,
				...formatting,
				selectColumns: guarded,
			});
			expect(readStored()).toStrictEqual({
				maxLines: 2,
				selectColumns: guarded,
			});
			expect(setSavedViewPreferences).not.toHaveBeenCalled();
		});

		it('updates only the saved view in saved view mode', () => {
			const { updater, redirectWithOptionsData, applySavedViewUpdate } = setup();

			updater.updateColumns([resourceKind], PreferenceMode.SAVED_VIEW);

			expect(redirectWithOptionsData).not.toHaveBeenCalled();
			expect(getLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS)).toBeNull();
			expect(applySavedViewUpdate(preferences)).toStrictEqual({
				columns: [timestamp, body, resourceKind],
				formatting,
			});
		});

		it('starts a saved view without preferences on the default formatting', () => {
			const { updater, applySavedViewUpdate } = setup();

			updater.updateColumns([resourceKind], PreferenceMode.SAVED_VIEW);

			expect(applySavedViewUpdate(null)).toStrictEqual({
				columns: [timestamp, body, resourceKind],
				formatting: DEFAULT_LOGS_FORMATTING,
			});
		});
	});

	describe('updateFormatting', () => {
		const next: FormattingOptions = {
			maxLines: 5,
			format: 'raw',
			fontSize: FontSize.LARGE,
			version: 1,
		};

		it('writes the formatting to the url and localStorage, keeping the columns', () => {
			setLocalStorageKey(
				LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS,
				JSON.stringify({ selectColumns: [resourceKind] }),
			);
			const { updater, redirectWithOptionsData, setSavedViewPreferences } =
				setup();

			updater.updateFormatting(next, PreferenceMode.DIRECT);

			expect(redirectWithOptionsData).toHaveBeenCalledWith({
				...defaultOptionsQuery,
				...next,
			});
			expect(readStored()).toStrictEqual({
				selectColumns: [resourceKind],
				...next,
			});
			expect(setSavedViewPreferences).not.toHaveBeenCalled();
		});

		it('updates only the saved view in saved view mode', () => {
			const { updater, redirectWithOptionsData, applySavedViewUpdate } = setup();

			updater.updateFormatting(next, PreferenceMode.SAVED_VIEW);

			expect(redirectWithOptionsData).not.toHaveBeenCalled();
			expect(getLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS)).toBeNull();
			expect(applySavedViewUpdate(preferences)).toStrictEqual({
				columns: [],
				formatting: next,
			});
			expect(applySavedViewUpdate(null)).toStrictEqual({
				columns: [],
				formatting: next,
			});
		});
	});
});
