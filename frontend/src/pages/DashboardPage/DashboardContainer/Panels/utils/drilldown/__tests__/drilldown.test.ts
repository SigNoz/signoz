import type { BuilderQuery } from 'types/api/v5/queryRange';

import { stepClickTimeRange } from '../chartClickTimeRange';
import { getDataLinks } from '../getDataLinks';
import { resolvePanelContextLinks } from '../resolvePanelContextLinks';
import { resolveDrilldownSignal } from '../signal';

// The v5 BuilderQuery union is too verbose to construct field-typed inline; cast at the boundary.
function builderQuery(spec: Record<string, unknown>): BuilderQuery {
	return spec as unknown as BuilderQuery;
}

describe('resolveDrilldownSignal', () => {
	it('maps logs/traces directly', () => {
		expect(resolveDrilldownSignal(builderQuery({ signal: 'logs' }))).toBe('logs');
		expect(resolveDrilldownSignal(builderQuery({ signal: 'traces' }))).toBe(
			'traces',
		);
	});

	it('falls back to metrics for metrics, meter and unknown/missing signals', () => {
		expect(resolveDrilldownSignal(builderQuery({ signal: 'metrics' }))).toBe(
			'metrics',
		);
		expect(resolveDrilldownSignal(builderQuery({ signal: 'meter' }))).toBe(
			'metrics',
		);
		expect(resolveDrilldownSignal(undefined)).toBe('metrics');
	});
});

describe('resolvePanelContextLinks', () => {
	it('substitutes the clicked field value (_-prefixed) into the label and URL', () => {
		const resolved = resolvePanelContextLinks(
			[
				{
					name: 'Runbook for {{_service.name}}',
					url: 'https://wiki/{{_service.name}}',
				},
			],
			{ '_service.name': 'frontend' },
		);

		expect(resolved).toHaveLength(1);
		expect(resolved[0].label).toBe('Runbook for frontend');
		expect(resolved[0].url).toBe('https://wiki/frontend');
	});

	it('drops links without a URL', () => {
		expect(resolvePanelContextLinks([{ name: 'No URL' }], {})).toStrictEqual([]);
		expect(resolvePanelContextLinks(undefined, {})).toStrictEqual([]);
	});

	it('keeps the raw URL when renderVariables is false', () => {
		const resolved = resolvePanelContextLinks(
			[
				{
					name: 'Literal',
					url: 'https://wiki/{{_service.name}}',
					renderVariables: false,
				},
			],
			{ '_service.name': 'frontend' },
		);

		expect(resolved[0].url).toBe('https://wiki/{{_service.name}}');
	});

	it('carries targetBlank through, defaulting to true when unset', () => {
		const resolved = resolvePanelContextLinks(
			[
				{ name: 'Same tab', url: 'https://wiki/a', targetBlank: false },
				{ name: 'New tab', url: 'https://wiki/b', targetBlank: true },
				{ name: 'Unset', url: 'https://wiki/c' },
				{
					name: 'Literal',
					url: 'https://wiki/d',
					targetBlank: false,
					renderVariables: false,
				},
			],
			{},
		);

		expect(resolved.map((link) => link.targetBlank)).toStrictEqual([
			false,
			true,
			true,
			false,
		]);
	});
});

describe('stepClickTimeRange', () => {
	it('returns [clickedTs, clickedTs + step] for a non-APM query', () => {
		expect(
			stepClickTimeRange({
				clickedDataTimestamp: 1000,
				queryName: 'A',
				builderQueries: [builderQuery({ name: 'A', signal: 'logs' })],
				stepInterval: 30,
			}),
		).toStrictEqual({ startTime: 1000, endTime: 1030 });
	});

	it('falls back to a 60s step when no interval is provided', () => {
		expect(
			stepClickTimeRange({
				clickedDataTimestamp: 1000,
				queryName: 'A',
				builderQueries: [
					builderQuery({
						name: 'A',
						signal: 'metrics',
						aggregations: [{ metricName: 'custom_metric' }],
					}),
				],
			}),
		).toStrictEqual({ startTime: 1000, endTime: 1060 });
	});
});

describe('getDataLinks', () => {
	it('adds a "View Trace Details" link when the filters carry a trace_id', () => {
		expect(
			getDataLinks([
				{ filterKey: 'service.name', filterValue: 'frontend', operator: '=' },
				{ filterKey: 'trace_id', filterValue: 'abc123', operator: '=' },
			]),
		).toStrictEqual([
			{
				id: 'view-trace-details',
				label: 'View Trace Details',
				url: '/trace/abc123',
			},
		]);
	});

	it('returns no links when there is no trace_id', () => {
		expect(
			getDataLinks([
				{ filterKey: 'service.name', filterValue: 'frontend', operator: '=' },
			]),
		).toStrictEqual([]);
	});
});
