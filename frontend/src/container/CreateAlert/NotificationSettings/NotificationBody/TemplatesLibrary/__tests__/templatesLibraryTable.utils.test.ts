import { NOTIFICATION_TEMPLATE_SEEDS } from 'mocks-server/__mockdata__/notificationTemplates';

import { sortTemplates } from '../templatesLibraryTable.utils';

const CUSTOM = NOTIFICATION_TEMPLATE_SEEDS.filter(
	({ type }) => type === 'custom',
);

describe('sortTemplates', () => {
	it('sorts by name, ignoring case', () => {
		expect(
			sortTemplates(CUSTOM, { columnName: 'name', order: 'asc' }).map(
				({ name }) => name,
			),
		).toStrictEqual([
			'Kubernetes pod restarts',
			'On-call brief',
			'Payments on-call',
		]);
	});

	it('sorts by last update, newest first', () => {
		expect(
			sortTemplates(CUSTOM, { columnName: 'updatedAt', order: 'desc' }).map(
				({ id }) => id,
			),
		).toStrictEqual([
			'tpl-pod-restarts',
			'tpl-oncall-brief',
			'tpl-payments-oncall',
		]);
	});
});
