import {
	type ContextNodeDTO,
	type DataViewDTO,
	DataShapeDTO,
	type PageContextDTO,
	type SeriesPointSelectionDTO,
	StreamStateDTO,
	type TimeRangeDTO,
} from '@signozhq/noz-client';

import type { AssistantContextGetter } from '../../types';
import {
	focusAssistantContext,
	registerAssistantContext,
	snapshotAssistantContext,
} from '../usePageContextStore';

const SURFACE = 'dashboard.detail';
const TIME: TimeRangeDTO = {
	mode: 'range',
	startMs: 1795946400000,
	endMs: 1795950000000,
	preset: '1h',
};
const POINT: SeriesPointSelectionDTO = {
	kind: 'series_point',
	atMs: 1795948200000,
	value: 812,
};

const cleanups: (() => void)[] = [];

function register(id: string, getter: AssistantContextGetter): () => void {
	const cleanup = registerAssistantContext(id, getter);
	cleanups.push(cleanup);
	return cleanup;
}

function focus(id: string): () => void {
	const cleanup = focusAssistantContext(id);
	cleanups.push(cleanup);
	return cleanup;
}

function snapshot(activeViewPath: string[] = []): PageContextDTO {
	const page = snapshotAssistantContext({
		surface: SURFACE,
		activeViewPath,
	});
	if (!page) {
		throw new Error('expected a page');
	}
	return page;
}

function panelNode(id: string, view?: Partial<DataViewDTO>): ContextNodeDTO {
	return {
		target: { kind: 'dashboard_panel', resourceId: id },
		state: view
			? {
					dataViews: [
						{ key: 'panel_chart', shape: DataShapeDTO.timeseries, ...view },
					],
				}
			: undefined,
	};
}

afterEach(() => {
	cleanups.splice(0).forEach((cleanup) => cleanup());
});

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

	it('keeps lists within the backend limits', () => {
		register('variables', () => ({
			state: {
				variableValues: Array.from({ length: 40 }, (_, i) => ({
					name: `v${i}`,
					value: i,
				})),
			},
		}));
		register('too-deep', () => ({
			path: Array.from({ length: 7 }, (_, i) => panelNode(`deep-${i}`)),
		}));
		['a', 'b', 'c', 'd', 'e'].forEach((id) =>
			register(`panel-${id}`, () => ({ path: [panelNode(id)] })),
		);
		register('panel-a-again', () => ({ path: [panelNode('a')] }));
		focus('panel-e');

		const page = snapshot(['a', 'b', 'c', 'd', 'e', 'f', 'g']);

		expect(page.state?.variableValues).toHaveLength(32);
		expect(page.state?.activeViewPath).toStrictEqual([
			'a',
			'b',
			'c',
			'd',
			'e',
			'f',
		]);
		expect(
			page.activePaths?.map((path) => path.nodes[0].target.resourceId),
		).toStrictEqual(['e', 'a', 'b', 'c']);
	});

	it('cuts long value lists and texts to the backend limits', () => {
		register('variables', () => ({
			state: {
				variableValues: [
					{ name: 'service', value: Array.from({ length: 40 }, (_, i) => `s${i}`) },
					{ name: 'note', value: 'x'.repeat(2000) },
				],
				settings: [{ name: 'format', value: 'y'.repeat(300) }],
			},
		}));

		const { variableValues, settings } = snapshot().state ?? {};

		expect(variableValues?.[0].value).toHaveLength(32);
		expect(variableValues?.[1].value).toHaveLength(1024);
		expect(settings?.[0].value).toHaveLength(256);
	});

	it('keeps a focused view and its selection past the view limit', () => {
		register('views', () => ({
			state: {
				dataViews: [
					...Array.from({ length: 8 }, (_, i) => ({
						key: `view_${i}`,
						shape: DataShapeDTO.timeseries,
					})),
					{
						key: 'view_focused',
						shape: DataShapeDTO.timeseries,
						focused: true,
						selections: [POINT],
					},
				],
			},
		}));

		const dataViews = snapshot().state?.dataViews ?? [];

		expect(dataViews).toHaveLength(8);
		expect(dataViews[0]).toMatchObject({
			key: 'view_focused',
			focused: true,
			selections: [POINT],
		});
	});

	it('leaves out names, keys and filters the backend would reject', () => {
		register('page', () => ({
			state: {
				variableValues: [
					{ name: '', value: 'x' },
					{ name: 'env', value: 'prod' },
				],
				settings: [
					{ name: 'Format', value: 'raw' },
					{ name: 'format', value: 'list' },
				],
				dataViews: [
					{
						key: 'panel_chart',
						shape: DataShapeDTO.timeseries,
						focused: true,
						filter: { expression: 'x'.repeat(8193) },
						settings: [{ name: 'size_by', value: 'y'.repeat(300) }],
						visibleFields: [{ name: '' }, { name: 'service.name' }],
						selections: [
							{ kind: 'table_row', keys: [{ name: '', value: 'a' }] },
							{
								...POINT,
								series: [
									{ name: '', value: 1 },
									{ name: 'host', value: 'h1' },
								],
							},
						],
					},
					{ key: 'Bad Key', shape: DataShapeDTO.table },
				],
			},
		}));

		const state = snapshot().state;
		const [view] = state?.dataViews ?? [];

		expect(state?.variableValues).toStrictEqual([{ name: 'env', value: 'prod' }]);
		expect(state?.settings).toStrictEqual([{ name: 'format', value: 'list' }]);
		expect(state?.dataViews).toHaveLength(1);
		expect(view.filter).toBeUndefined();
		expect(view.settings?.[0].value).toHaveLength(256);
		expect(view.visibleFields).toStrictEqual([{ name: 'service.name' }]);
		expect(view.selections).toStrictEqual([
			{ ...POINT, series: [{ name: 'host', value: 'h1' }] },
		]);
	});
});
