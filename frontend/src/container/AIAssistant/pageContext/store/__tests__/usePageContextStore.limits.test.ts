import { type DataViewDTO, DataShapeDTO } from '@signozhq/noz-client';
import * as Sentry from '@sentry/react';

import {
	cleanUpRegistrations,
	focus,
	panelNode,
	POINT,
	register,
	snapshot,
} from './pageContextTestUtils';

jest.mock('@sentry/react', () => ({ captureException: jest.fn() }));

afterEach(() => {
	cleanUpRegistrations();
	jest.mocked(Sentry.captureException).mockClear();
});

describe('usePageContextStore limits and cleaning', () => {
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

	it('cuts texts by code point, never through an emoji', () => {
		const text = `${'a'.repeat(1023)}😀`;
		register('variables', () => ({
			state: { variableValues: [{ name: 'note', value: `${text}b` }] },
		}));

		expect(snapshot().state?.variableValues?.[0].value).toBe(text);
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

	it('leaves out a root or path whose kind the backend would reject', () => {
		register('dashboard', () => ({
			root: { kind: 'dashboard', resourceId: 'd1' },
		}));
		register('bad-root', () => ({
			root: { kind: 'Dashboard Panel', resourceId: 'p1' },
		}));
		register('bad-path', () => ({
			path: [{ target: { kind: 'k8s-pod', resourceId: 'pod-1' } }],
		}));

		const page = snapshot();

		expect(page.root).toStrictEqual({ kind: 'dashboard', resourceId: 'd1' });
		expect(page.activePaths).toBeUndefined();
	});

	it('reports and leaves out a part the builder cannot read, and still sends the rest', () => {
		const brokenView: DataViewDTO = JSON.parse(
			'{ "key": "panel_chart", "shape": "timeseries", "filter": {} }',
		);
		register('variables', () => ({
			state: { variableValues: [{ name: 'env', value: 'prod' }] },
		}));
		register('broken', () => ({ state: { dataViews: [brokenView] } }));

		const { state } = snapshot();

		expect(state).toStrictEqual({
			variableValues: [{ name: 'env', value: 'prod' }],
		});
		expect(Sentry.captureException).toHaveBeenCalledTimes(1);
	});
});
