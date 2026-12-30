import { createTestPlot } from 'lib/uPlotV2/__tests__/fixtures/testPlot';
import { render, screen } from 'tests/test-utils';
import { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';
import type uPlot from 'uplot';

import { BillingBarChartTooltip } from '../BillingBarChartTooltip';

function makeUPlotInstance(
	seriesLabels: string[],
	values: number[][] = [
		[100, 200],
		[50, 80],
	],
): uPlot {
	return createTestPlot({
		data: [[1000, 2000], ...values],
		cursor: { idx: 0 },
		series: [
			{ label: 'Timestamp', show: true, stroke: '#000' },
			...seriesLabels.map((label) => ({
				label,
				show: true,
				stroke: '#aabbcc',
			})),
		],
	});
}

function makeBillingApiResponse(
	entries: { legend: string; quantity: (number | null)[]; unit: string }[],
): MetricRangePayloadProps {
	return {
		data: {
			result: entries.map((e) => ({
				legend: e.legend,
				queryName: e.legend,
				metric: {},
				values: [[1000, '10']] as [number, string][],
				quantity: e.quantity as number[],
				unit: e.unit,
			})),
			resultType: '',
			newResult: { data: { result: [], resultType: '' } },
		},
	};
}

const baseTooltipArgs = {
	isPinned: false,
	dismiss: jest.fn(),
	viaSync: false,
	seriesIndex: 1,
	dataIndexes: [null, 0, 0],
	hit: { kind: 'series', key: 'series:1', data: { seriesIndex: 1 } },
};

const rowTexts = (): string[] =>
	screen.getAllByTestId('chart-tooltip-row').map((row) => row.textContent ?? '');

describe('BillingBarChartTooltip', () => {
	it('adds the billed quantity and unit to each series cost', () => {
		render(
			<BillingBarChartTooltip
				{...baseTooltipArgs}
				uPlotInstance={makeUPlotInstance(['Logs', 'Traces'])}
				billingApiResponse={makeBillingApiResponse([
					{ legend: 'Logs', quantity: [1.5, 2.0], unit: 'GB' },
					{ legend: 'Traces', quantity: [500, 800], unit: 'spans' },
				])}
			/>,
		);

		expect(rowTexts().join('\n')).toMatch(/Logs\$100 - 1\.5 GB/);
		expect(rowTexts().join('\n')).toMatch(/Traces\$50 - 500 spans/);
	});

	it('heads a daily bar with its date alone', () => {
		render(
			<BillingBarChartTooltip
				{...baseTooltipArgs}
				uPlotInstance={makeUPlotInstance(['Logs', 'Traces'])}
				billingApiResponse={makeBillingApiResponse([])}
			/>,
		);

		expect(screen.getByTestId('chart-tooltip-title')).toHaveTextContent(
			/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/,
		);
	});

	it('omits the quantity when there is none at the point', () => {
		render(
			<BillingBarChartTooltip
				{...baseTooltipArgs}
				uPlotInstance={makeUPlotInstance(['Logs', 'Traces'])}
				billingApiResponse={makeBillingApiResponse([
					{ legend: 'Logs', quantity: [null, null], unit: 'GB' },
				])}
			/>,
		);

		expect(screen.queryByText(/null GB/i)).not.toBeInTheDocument();
		expect(rowTexts().join('\n')).toMatch(/Logs\$100$/m);
		expect(screen.getByTestId('uplot-tooltip-container')).toBeInTheDocument();
	});

	it('formats the cost with trailing zeros stripped (0.3076 → $0.3)', () => {
		render(
			<BillingBarChartTooltip
				{...baseTooltipArgs}
				dataIndexes={[null, 0]}
				uPlotInstance={makeUPlotInstance(['Logs'], [[0.3076171875, 1]])}
				billingApiResponse={makeBillingApiResponse([
					{ legend: 'Logs', quantity: [1.23], unit: 'GB' },
				])}
			/>,
		);

		expect(screen.getByTestId('chart-tooltip-active')).toHaveTextContent(
			'$0.3 - 1.23 GB',
		);
	});

	it('leaves the cost alone for a series the billing response does not know', () => {
		render(
			<BillingBarChartTooltip
				{...baseTooltipArgs}
				uPlotInstance={makeUPlotInstance(['Logs', 'Traces'])}
				billingApiResponse={makeBillingApiResponse([])}
			/>,
		);

		expect(rowTexts()).toStrictEqual(
			expect.arrayContaining(['Logs$100', 'Traces$50']),
		);
	});
});
