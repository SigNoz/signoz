import ROUTES from 'constants/routes';

import auditLogsLoaderConfig from '../configs/auditLogsLoaderConfig';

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
