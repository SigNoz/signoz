import {
	type ContextTargetRefDTO,
	DataShapeDTO,
	StreamStateDTO,
} from '@signozhq/noz-client';

import {
	clearAssistantRoot,
	selectAssistantRoot,
	setAssistantRoot,
	snapshotAssistantContext,
	usePageContextStore,
} from '../usePageContextStore';
import {
	cleanUpRegistrations,
	focus,
	panelNode,
	POINT,
	register,
	snapshot,
	SURFACE,
	TIME,
} from './pageContextTestUtils';

afterEach(cleanUpRegistrations);

describe('usePageContextStore', () => {
	it('returns no page without a surface, and the surface alone when nothing is registered', () => {
		expect(
			snapshotAssistantContext({ surface: null, activeViewPath: [] }),
		).toBeNull();
		expect(snapshot()).toStrictEqual({ surface: SURFACE });
	});

	it('merges every owner into one page state, later owners winning by name and key', () => {
		register('dashboard', () => ({
			root: { kind: 'dashboard', resourceId: 'd1', resourceName: null },
			state: {
				variableValues: [{ name: 'env', value: 'prod' }],
				dataViews: [{ key: 'panel_chart', shape: DataShapeDTO.value }],
			},
		}));
		register('time', () => ({ state: { time: TIME } }));
		register('variables', () => ({
			state: {
				variableValues: [
					{ name: 'env', value: 'staging' },
					{ name: 'service', value: ['cart'] },
				],
				dataViews: [{ key: 'panel_chart', shape: DataShapeDTO.timeseries }],
			},
		}));

		expect(snapshot(['overview'])).toStrictEqual({
			surface: SURFACE,
			root: { kind: 'dashboard', resourceId: 'd1' },
			state: {
				time: TIME,
				activeViewPath: ['overview'],
				variableValues: [
					{ name: 'env', value: 'staging' },
					{ name: 'service', value: ['cart'] },
				],
				dataViews: [{ key: 'panel_chart', shape: DataShapeDTO.timeseries }],
			},
		});
	});

	it("takes the focused owner's root over a later owner's", () => {
		register('panel', () => ({ root: { kind: 'dashboard', resourceId: 'd1' } }));
		register('drawer', () => ({ root: { kind: 'alert', resourceId: 'a1' } }));
		focus('panel');

		expect(snapshot().root).toStrictEqual({
			kind: 'dashboard',
			resourceId: 'd1',
		});
	});

	it('merges the fields owners add to the same view', () => {
		register('query', () => ({
			state: {
				dataViews: [
					{ key: 'log_explorer', shape: DataShapeDTO.table, signal: 'logs' },
				],
			},
		}));
		register('columns', () => ({
			state: {
				dataViews: [
					{
						key: 'log_explorer',
						shape: DataShapeDTO.list,
						visibleFields: [{ name: 'service.name' }],
					},
				],
			},
		}));

		expect(snapshot().state?.dataViews).toStrictEqual([
			{
				key: 'log_explorer',
				shape: DataShapeDTO.list,
				signal: 'logs',
				visibleFields: [{ name: 'service.name' }],
			},
		]);
	});

	it("marks only the focused owner's path, puts it first, and clears focus when that owner leaves", () => {
		register('panel-a', () => ({ path: [panelNode('a')] }));
		const leaveB = register('panel-b', () => ({ path: [panelNode('b')] }));
		focus('panel-b');

		expect(snapshot().activePaths).toStrictEqual([
			{
				focused: true,
				nodes: [{ target: { kind: 'dashboard_panel', resourceId: 'b' } }],
			},
			{ nodes: [{ target: { kind: 'dashboard_panel', resourceId: 'a' } }] },
		]);

		leaveB();
		register('panel-b', () => ({ path: [panelNode('b')] }));

		expect(snapshot().activePaths?.some((path) => path.focused)).toBe(false);
	});

	it('clears focus only from the owner that still holds it', () => {
		register('panel-a', () => ({ path: [panelNode('a')] }));
		register('panel-b', () => ({ path: [panelNode('b')] }));
		const blurA = focus('panel-a');
		const blurB = focus('panel-b');

		blurA();

		expect(snapshot().activePaths?.[0]).toStrictEqual({
			focused: true,
			nodes: [{ target: { kind: 'dashboard_panel', resourceId: 'b' } }],
		});

		blurB();

		expect(snapshot().activePaths?.some((path) => path.focused)).toBe(false);
	});

	it('keeps selections only on the one focused view of a focused path', () => {
		register('pinned', () => ({
			path: [panelNode('a', { focused: true, selections: [POINT] })],
		}));
		register('open', () => ({
			path: [panelNode('b', { focused: true, selections: [POINT] })],
		}));
		register('page', () => ({
			state: {
				dataViews: [
					{ key: 'first', shape: DataShapeDTO.table, focused: true },
					{ key: 'second', shape: DataShapeDTO.table, focused: true },
				],
			},
		}));
		focus('open');

		const page = snapshot();

		expect(page.activePaths?.map((path) => path.nodes[0].state)).toStrictEqual([
			{
				dataViews: [
					{
						key: 'panel_chart',
						shape: DataShapeDTO.timeseries,
						focused: true,
						selections: [POINT],
					},
				],
			},
			{
				dataViews: [
					{ key: 'panel_chart', shape: DataShapeDTO.timeseries, focused: true },
				],
			},
		]);
		expect(page.state?.dataViews).toStrictEqual([
			{ key: 'first', shape: DataShapeDTO.table, focused: true },
			{ key: 'second', shape: DataShapeDTO.table },
		]);
	});

	it('never lets an old cleanup remove a newer getter under the same id', () => {
		const leaveStale = register('picker', () => ({ state: { time: TIME } }));
		register('picker', () => ({ state: { stream: StreamStateDTO.active } }));
		leaveStale();

		expect(snapshot().state).toStrictEqual({ stream: StreamStateDTO.active });
	});

	it('leaves out a getter that throws', () => {
		register('broken', () => {
			throw new Error('unmounted store');
		});
		register('time', () => ({ state: { time: TIME } }));

		expect(snapshot()).toStrictEqual({ surface: SURFACE, state: { time: TIME } });
	});

	it('drops every time on a streaming state', () => {
		register('picker', () => ({ state: { time: TIME } }));
		register('live', () => ({
			state: {
				stream: StreamStateDTO.active,
				dataViews: [{ key: 'live_log_list', shape: DataShapeDTO.list, time: TIME }],
			},
		}));

		expect(snapshot().state).toStrictEqual({
			stream: StreamStateDTO.active,
			dataViews: [{ key: 'live_log_list', shape: DataShapeDTO.list }],
		});
	});
});

describe('selectAssistantRoot', () => {
	const DASHBOARD: ContextTargetRefDTO = { kind: 'dashboard', resourceId: 'd1' };
	const ALERT: ContextTargetRefDTO = { kind: 'alert', resourceId: 'a1' };

	function own(id: string, root: ContextTargetRefDTO): () => void {
		const leave = register(id, () => ({ root }));
		setAssistantRoot(id, root);
		return leave;
	}

	const pillRoot = (): ContextTargetRefDTO | null =>
		selectAssistantRoot(usePageContextStore.getState());

	it('picks the focused owner', () => {
		own('dashboard', DASHBOARD);
		own('alert', ALERT);
		focus('dashboard');

		expect(pillRoot()).toStrictEqual(DASHBOARD);
	});

	it('falls back to the last owner to register', () => {
		own('dashboard', DASHBOARD);
		own('alert', ALERT);

		expect(pillRoot()).toStrictEqual(ALERT);
	});

	it('keeps an owner in place as its name loads', () => {
		own('dashboard', DASHBOARD);
		own('alert', ALERT);

		setAssistantRoot('dashboard', {
			...DASHBOARD,
			resourceName: 'Prod overview',
		});

		expect(pillRoot()).toStrictEqual(ALERT);
	});

	it('shows the root Send carries when roots arrive out of registration order', () => {
		register('dashboard', () => ({ root: DASHBOARD }));
		register('alert', () => ({ root: ALERT }));

		setAssistantRoot('alert', ALERT);
		setAssistantRoot('dashboard', DASHBOARD);

		expect(pillRoot()).toStrictEqual(ALERT);
		expect(snapshot().root).toStrictEqual(ALERT);
	});

	it('is null once every root clears', () => {
		own('dashboard', DASHBOARD);

		clearAssistantRoot('dashboard');

		expect(pillRoot()).toBeNull();
	});

	it("forgets an owner's root once it leaves", () => {
		const leave = own('dashboard', DASHBOARD);

		leave();

		expect(usePageContextStore.getState().roots.has('dashboard')).toBe(false);
	});
});
