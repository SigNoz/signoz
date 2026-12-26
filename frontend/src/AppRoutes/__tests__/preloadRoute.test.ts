import ROUTES from 'constants/routes';

import { preloadRoute } from '../preloadRoute';
import { ALL_ROUTES } from '../routes';
import { TAB_PRELOADS } from '../tabPreloads';

function spyOnPagePreload(key: string): jest.SpyInstance {
	const route = ALL_ROUTES.find((candidate) => candidate.key === key);
	if (!route?.component.preload) {
		throw new Error(`${key} is not preloadable`);
	}
	return jest.spyOn(route.component, 'preload').mockResolvedValue(undefined);
}

describe('preloadRoute', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('loads the page a path opens and no other', async () => {
		const services = spyOnPagePreload('APPLICATION');
		const service = spyOnPagePreload('SERVICE_METRICS');

		await preloadRoute(`${ROUTES.APPLICATION}/frontend?relativeTime=30m`);

		expect(service).toHaveBeenCalledTimes(1);
		expect(services).not.toHaveBeenCalled();
	});

	it('loads the tab a module page opens on', async () => {
		spyOnPagePreload('TRACES_EXPLORER');
		const tab = TAB_PRELOADS.TRACES_EXPLORER;
		if (!tab) {
			throw new Error('TRACES_EXPLORER has no tab');
		}
		const tabPreload = jest.spyOn(tab, 'preload').mockResolvedValue(undefined);

		await preloadRoute(ROUTES.TRACES_EXPLORER);

		expect(tabPreload).toHaveBeenCalledTimes(1);
	});

	it('ignores a sidebar key that is not a path', async () => {
		const spies = ['APPLICATION', 'ALL_DASHBOARD'].map(spyOnPagePreload);

		await preloadRoute('support');

		spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
	});
});
