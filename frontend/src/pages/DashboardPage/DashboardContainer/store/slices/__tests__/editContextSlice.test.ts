import { dashboardResponse } from '../../../../stories/__story_mockdata__/dashboard';
import { useDashboardStore } from '../../useDashboardStore';

const refetch = (): void => undefined;

const { data: hostDashboard } = dashboardResponse({
	panels: 0,
	sectioned: false,
	variables: [],
	locked: false,
});

function store(): ReturnType<typeof useDashboardStore.getState> {
	return useDashboardStore.getState();
}

describe('editContextSlice.setEditContext', () => {
	beforeEach(() => {
		store().setEditContext({ dashboardId: '', refetch });
	});

	it('defaults to the dashboards API entry and an editable mount', () => {
		store().setEditContext({ dashboardId: 'dash-1', refetch });

		expect(store().readOnlyDashboard).toBeNull();
		expect(store().readOnly).toBe(false);
	});

	it("stores the host's dashboard on a read-only mount", () => {
		store().setEditContext({
			dashboardId: 'system',
			refetch,
			dashboard: hostDashboard,
			readOnly: true,
		});

		expect(store().readOnlyDashboard).toBe(hostDashboard);
		expect(store().readOnly).toBe(true);
	});

	it('ignores the dashboard on an editable mount, which reads the patched cache', () => {
		store().setEditContext({
			dashboardId: 'dash-1',
			refetch,
			dashboard: hostDashboard,
		});

		expect(store().readOnlyDashboard).toBeNull();
	});

	it('clears read-only when the next mount does not ask for it', () => {
		store().setEditContext({
			dashboardId: 'system',
			refetch,
			dashboard: hostDashboard,
			readOnly: true,
		});
		store().setEditContext({ dashboardId: 'dash-1', refetch });

		expect(store().readOnly).toBe(false);
		expect(store().readOnlyDashboard).toBeNull();
	});

	// Called during render: a set on every call would re-render subscribers in a loop.
	it('is a no-op when called again with equal values', () => {
		store().setEditContext({ dashboardId: 'dash-1', refetch });
		const listener = jest.fn();
		const unsubscribe = useDashboardStore.subscribe(listener);

		store().setEditContext({ dashboardId: 'dash-1', refetch });

		expect(listener).not.toHaveBeenCalled();
		unsubscribe();
	});

	it('is a no-op for an equal inline controls object', () => {
		store().setEditContext({
			dashboardId: 'dash-1',
			refetch,
			controls: { header: false },
		});
		const listener = jest.fn();
		const unsubscribe = useDashboardStore.subscribe(listener);

		store().setEditContext({
			dashboardId: 'dash-1',
			refetch,
			controls: { header: false },
		});

		expect(listener).not.toHaveBeenCalled();
		expect(store().controls.header.share).toBe(false);
		unsubscribe();
	});

	it('resolves controls against read-only', () => {
		store().setEditContext({ dashboardId: 'dash-1', refetch, readOnly: true });

		expect(store().controls.panelActions.edit).toBe(false);
		expect(store().controls.panelActions.view).toBe(true);
	});

	it('treats a runner with the same key as unchanged, a new key as a change', () => {
		const run = jest.fn();
		store().setEditContext({
			dashboardId: 'dash-1',
			refetch,
			queryRunner: { key: 'public:a', run },
		});
		const listener = jest.fn();
		const unsubscribe = useDashboardStore.subscribe(listener);

		store().setEditContext({
			dashboardId: 'dash-1',
			refetch,
			queryRunner: { key: 'public:a', run: jest.fn() },
		});
		expect(listener).not.toHaveBeenCalled();

		store().setEditContext({
			dashboardId: 'dash-1',
			refetch,
			queryRunner: { key: 'public:b', run },
		});
		expect(store().queryRunner?.key).toBe('public:b');
		unsubscribe();
	});
});
