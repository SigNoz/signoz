import type { ReactNode } from 'react';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import type { PanelMenuContext } from 'pages/DashboardPage/DashboardContainer/Panels/interactions';
import { AllTheProviders, renderHook } from 'tests/test-utils';

import { useDashboardStore } from '../../../../store/useDashboardStore';
import { useHostPanelMenuItems } from '../useHostPanelMenuItems';

const panel = {
	kind: 'Panel',
	spec: {
		display: { name: 'CPU' },
		plugin: { kind: 'signoz/TimeSeriesPanel', spec: {} },
		queries: [],
	},
} as unknown as DashboardtypesPanelDTO;

const wrapper = ({ children }: { children: ReactNode }): JSX.Element => (
	<AllTheProviders>{children}</AllTheProviders>
);

const hostItems = (): ReturnType<typeof useHostPanelMenuItems> =>
	renderHook(() => useHostPanelMenuItems('p1', panel), { wrapper }).result
		.current;

function setPanelMenuActions(
	panelMenuActions?: Parameters<
		ReturnType<typeof useDashboardStore.getState>['setEditContext']
	>[0]['panelMenuActions'],
): void {
	useDashboardStore
		.getState()
		.setEditContext({ dashboardId: 'd1', refetch: jest.fn(), panelMenuActions });
}

describe('useHostPanelMenuItems', () => {
	afterEach(() => setPanelMenuActions(undefined));

	it('adds nothing when the host passes no items', () => {
		setPanelMenuActions(undefined);
		expect(hostItems()).toStrictEqual([]);
	});

	it("renders the host's items with the panel, its query and the dashboard window", () => {
		const run = jest.fn();
		let seen: PanelMenuContext | undefined;
		setPanelMenuActions((context) => {
			seen = context;
			return [
				{ id: 'explore', testId: 'open-explorer', label: 'Explore', run },
				{ id: 'off', label: 'Off', run, disabledReason: 'No query' },
			];
		});

		const [explore, off] = hostItems() as Array<Record<string, unknown>>;

		expect(seen?.panelId).toBe('p1');
		expect(seen?.panel).toBe(panel);
		expect(seen?.query.builder).toBeDefined();
		expect(seen?.timeRange.endMs).toBeGreaterThan(seen?.timeRange.startMs ?? 0);
		expect(explore).toMatchObject({
			value: 'host-explore',
			label: 'Explore',
			testId: 'open-explorer',
			disabled: false,
		});
		(explore.onClick as () => void)();
		expect(run).toHaveBeenCalled();
		expect(off).toMatchObject({ disabled: true, disabledTooltip: 'No query' });
	});
});
