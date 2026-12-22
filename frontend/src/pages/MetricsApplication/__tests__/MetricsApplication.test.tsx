import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { useAssistantPageStore } from 'container/AIAssistant/pageContext/store/useAssistantPageStore';
import { back, getCurrentLocation } from 'lib/router/navigation';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import MetricsApplication from '../MetricsApplication';

// The `.ts` extension slips past jest.config.ts's useSafeNavigate mock, so the
// tab click moves the real router.
jest.mock('hooks/useSafeNavigate', () =>
	jest.requireActual('../../../hooks/useSafeNavigate.ts'),
);
jest.mock('container/MetricsApplication/Tabs/Overview', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('container/MetricsApplication/Tabs/DBCall', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('container/MetricsApplication/Tabs/External', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('container/ResourceAttributesFilter', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('../ApDex/ApDexApplication', () => ({
	__esModule: true,
	default: (): null => null,
}));

describe('MetricsApplication', () => {
	it('keeps an encoded slash in the service name when switching tabs', async () => {
		const user = userEvent.setup();
		render(<MetricsApplication />, undefined, {
			initialRoute: '/services/api%2Fworker',
			routePath: ROUTES.SERVICE_METRICS,
		});

		await user.click(screen.getByRole('tab', { name: 'DB Call Metrics' }));

		await waitFor(() => {
			const { pathname, search } = getCurrentLocation();
			expect(pathname).toBe('/services/api%2Fworker');
			expect(new URLSearchParams(search).get('tab')).toBe('DB_CALL_METRICS');
		});
	});

	it('sends the service and the tab a deep link opens', () => {
		render(<MetricsApplication />, undefined, {
			initialRoute: '/services/checkout?tab=DB_CALL_METRICS',
			routePath: ROUTES.SERVICE_METRICS,
		});

		expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
			'db_calls',
		]);
		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.servicedetail,
				activeViewPath: [],
			})?.root,
		).toStrictEqual({ kind: 'service', resourceId: 'checkout' });
	});

	it('sends the tab the user switches to, and follows back navigation', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<MetricsApplication />, undefined, {
			initialRoute: '/services/checkout?tab=DB_CALL_METRICS',
			routePath: ROUTES.SERVICE_METRICS,
		});

		await user.click(screen.getByRole('tab', { name: 'External Metrics' }));
		await waitFor(() =>
			expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
				'external_calls',
			]),
		);

		back();
		await waitFor(() =>
			expect(useAssistantPageStore.getState().activeViewPath).toStrictEqual([
				'db_calls',
			]),
		);
	});
});
