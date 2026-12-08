import getLocalStorageKey from 'api/browser/localstorage/get';
import removeLocalStorageKey from 'api/browser/localstorage/remove';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';
import ROUTES from 'constants/routes';
import { defaultAuditLogsSelectedColumns } from 'container/OptionsMenu/constants';
import { FontSize } from 'container/OptionsMenu/types';

import auditLogsLoaderConfig from '../configs/auditLogsLoaderConfig';
import { DEFAULT_LOGS_FORMATTING } from '../constants';

const auditColumns = [
	{ name: 'timestamp', signal: 'logs', fieldContext: 'log' },
	{ name: 'signoz.audit.outcome', signal: 'logs', fieldContext: 'attribute' },
];

const optionsSearch = `?options=${encodeURIComponent(
	JSON.stringify({ selectColumns: auditColumns, maxLines: 3 }),
)}`;

describe('auditLogsLoaderConfig url', () => {
	const openAt = (pathname: string): void => {
		window.history.pushState({}, '', `${pathname}${optionsSearch}`);
	};

	afterEach(() => {
		window.history.pushState({}, '', '/');
	});

	it('reads the options on the audit logs page', () => {
		openAt(ROUTES.AUDIT_LOGS);

		const result = auditLogsLoaderConfig.url();

		expect(result.columns).toStrictEqual(auditColumns);
		expect(result.formatting?.maxLines).toBe(3);
	});

	it.each([ROUTES.LOGS_EXPLORER, ROUTES.TRACES_EXPLORER])(
		'ignores the options of another page (%s)',
		(pathname) => {
			openAt(pathname);

			expect(auditLogsLoaderConfig.url()).toStrictEqual({ columns: [] });
		},
	);
});

describe('auditLogsLoaderConfig', () => {
	afterEach(() => {
		removeLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS);
	});

	it('tries localStorage, then the url, then the defaults', () => {
		expect(auditLogsLoaderConfig.priority).toStrictEqual([
			'local',
			'url',
			'default',
		]);
	});

	it('reads columns and formatting from localStorage', () => {
		setLocalStorageKey(
			LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS,
			JSON.stringify({
				selectColumns: auditColumns,
				maxLines: 4,
				format: 'raw',
				fontSize: FontSize.LARGE,
				version: 1,
			}),
		);

		expect(auditLogsLoaderConfig.local()).toStrictEqual({
			columns: auditColumns,
			formatting: {
				maxLines: 4,
				format: 'raw',
				fontSize: FontSize.LARGE,
				version: 1,
			},
		});
	});

	it('fills formatting the stored options leave out with the defaults', () => {
		setLocalStorageKey(
			LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS,
			JSON.stringify({ maxLines: 2 }),
		);

		expect(auditLogsLoaderConfig.local()).toStrictEqual({
			columns: [],
			formatting: { ...DEFAULT_LOGS_FORMATTING, maxLines: 2 },
		});
	});

	it.each([
		['nothing is stored', null],
		['the stored value is not JSON', 'not-json'],
	])('loads nothing from localStorage when %s', (_case, stored) => {
		if (stored !== null) {
			setLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS, stored);
		}

		expect(getLocalStorageKey(LOCALSTORAGE.AUDIT_LOGS_LIST_OPTIONS)).toBe(stored);
		expect(auditLogsLoaderConfig.local()).toStrictEqual({ columns: [] });
	});

	it('defaults to the audit columns and the shared logs formatting', () => {
		expect(auditLogsLoaderConfig.default()).toStrictEqual({
			columns: defaultAuditLogsSelectedColumns,
			formatting: DEFAULT_LOGS_FORMATTING,
		});
	});

	it('defaults to the timestamp and body columns, like Logs Explorer', () => {
		const columns = auditLogsLoaderConfig
			.default()
			.columns.map(({ name, fieldContext }) => `${fieldContext}:${name}`);

		expect(columns).toStrictEqual(['log:timestamp', 'log:body']);
	});
});
