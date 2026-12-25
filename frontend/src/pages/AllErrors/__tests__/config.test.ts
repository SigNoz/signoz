import { createInstance } from 'i18next';

import { getRoutes } from '../config';

describe('exceptions tabs', () => {
	it('names the tab from translations that arrive after the page code', async () => {
		const i18n = createInstance();
		await i18n.init({ lng: 'en', resources: {} });
		i18n.addResource('en', 'translation', 'routes.all_errors', 'All Exceptions');

		expect(getRoutes(i18n.t).map(({ name }) => name)).toStrictEqual([
			'All Exceptions',
		]);
	});
});
