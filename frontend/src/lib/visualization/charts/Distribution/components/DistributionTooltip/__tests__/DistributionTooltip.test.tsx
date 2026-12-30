import { resolveDistributionXAxis } from 'lib/visualization/charts/Distribution/layout';
import {
	type DistributionBarHit,
	DistributionHitKind,
	type DistributionPercentileHit,
} from 'lib/visualization/charts/Distribution/types';
import { render, screen, userEvent, within } from 'tests/test-utils';

import DistributionTooltip from '../DistributionTooltip';

import type { DistributionTooltipProps } from '../types';

// Buckets ≤ 10, (10, 20], (20, 40], > 40 in slots [0, 1] … [3, 4].
const xAxis = resolveDistributionXAxis([10, 20, 40]);
const counts = [
	[1, 4, 2, 0],
	[0, 6, 1, 1],
];
/** The chart resolved the cursor to `series` in `bucket`. */
function barAt(bucket: number, series: number | null): DistributionBarHit {
	return {
		kind: DistributionHitKind.Bar,
		key: `bar:${bucket}:${series ?? 'none'}`,
		data: { bucket, series },
	};
}

function renderTooltip(
	hit: DistributionBarHit | DistributionPercentileHit,
	overrides: Partial<DistributionTooltipProps> = {},
): void {
	render(
		<DistributionTooltip
			hit={hit}
			isPinned={false}
			dismiss={jest.fn()}
			xAxis={xAxis}
			labels={['{service.name="cart"}', '{service.name="checkout"}']}
			colors={['#f00', '#0f0']}
			counts={counts}
			otherMembers={[]}
			formatBound={(value): string => `${value} ms`}
			{...overrides}
		/>,
	);
}

/** The second drawn group is Other, summing `ad` and `quote`. */
const withOther: Partial<DistributionTooltipProps> = {
	labels: ['{service.name="cart"}', 'Other'],
	otherMembers: [
		{
			sourceIndex: 3,
			label: '{service.name="ad"}',
			color: '#00f',
			counts: [0, 4, 1, 0],
		},
		{
			sourceIndex: 5,
			label: '{service.name="quote"}',
			color: '#ff0',
			counts: [0, 2, 0, 1],
		},
	],
};
/** In (10, 20], over the second drawn group: Other. */
const overOther = (): DistributionBarHit => barAt(1, 1);

describe('DistributionTooltip', () => {
	const listRows = (): string[] =>
		within(screen.getByTestId('chart-tooltip-rows'))
			.getAllByTestId('chart-tooltip-row')
			.map((row) => row.textContent ?? '');

	it('lists every percentile on a hovered marker with its estimate', () => {
		renderTooltip({
			kind: DistributionHitKind.Percentile,
			key: 'distribution-percentile:p90+p99',
			data: {
				isCluster: false,
				members: [
					{ percentile: 90, value: 35, axisValue: 3, isOverflow: false },
					{ percentile: 99, value: 40, axisValue: 3, isOverflow: true },
				],
			},
		});

		expect(screen.getByTestId('chart-tooltip-title')).toHaveTextContent(
			'Percentiles',
		);
		expect(listRows()).toStrictEqual(['p90≈ 35 ms', 'p99> 40 ms']);
	});

	it('names the bucket under the cursor and its total', () => {
		renderTooltip(barAt(1, 0));

		expect(screen.getByTestId('chart-tooltip-summary-label')).toHaveTextContent(
			'10 ms – 20 ms',
		);
		expect(screen.getByTestId('chart-tooltip-summary-value')).toHaveTextContent(
			'10',
		);
	});

	it('puts the hovered group above the list, which runs largest first, with full labels', () => {
		renderTooltip(barAt(1, 0));

		expect(screen.getByTestId('chart-tooltip-active')).toHaveTextContent(
			'{service.name="cart"}4',
		);
		expect(listRows()).toStrictEqual(['{service.name="checkout"}6']);
	});

	it('shows a single group only above the divider, as the time-series tooltip does', () => {
		renderTooltip(barAt(1, 0), {
			labels: ['A'],
			colors: ['#f00'],
			counts: [counts[0]],
		});

		expect(screen.getByTestId('chart-tooltip-active')).toHaveTextContent('A4');
		expect(screen.queryByTestId('chart-tooltip-rows')).not.toBeInTheDocument();
	});

	it('names an empty bucket with no group above the divider', () => {
		renderTooltip(barAt(3, null));

		expect(screen.getByTestId('chart-tooltip-summary-value')).toHaveTextContent(
			'1',
		);
		expect(screen.queryByTestId('chart-tooltip-active')).not.toBeInTheDocument();
	});

	it('lists the groups Other sums while Other is hovered', () => {
		renderTooltip(overOther(), withOther);

		expect(screen.getByTestId('chart-tooltip-active')).toHaveTextContent(
			'Other (2)6',
		);
		expect(listRows()).toStrictEqual([
			'{service.name="ad"}4',
			'{service.name="quote"}2',
		]);
	});

	it('drills into a group of Other picked from the pinned tooltip', async () => {
		const dismiss = jest.fn() as jest.MockedFunction<
			DistributionTooltipProps['dismiss']
		>;
		const onOtherMemberClick = jest.fn() as jest.MockedFunction<
			NonNullable<DistributionTooltipProps['onOtherMemberClick']>
		>;
		renderTooltip(overOther(), {
			...withOther,
			isPinned: true,
			dismiss,
			onOtherMemberClick,
		});

		expect(screen.getByTestId('chart-tooltip-footer')).toHaveTextContent(
			'Click a series to drilldown',
		);
		await userEvent
			.setup()
			.click(screen.getAllByTestId('chart-tooltip-row-button')[1]);

		expect(dismiss).toHaveBeenCalledTimes(1);
		expect(onOtherMemberClick).toHaveBeenCalledWith(5, { x: 0, y: 0 });
	});

	it('asks for a click on Other to pin it before a group can be picked', () => {
		renderTooltip(overOther(), {
			...withOther,
			onOtherMemberClick: jest.fn(),
		});

		expect(screen.getByTestId('chart-tooltip-footer')).toHaveTextContent(
			'Click to pin, then pick a series',
		);
		expect(
			screen.queryByTestId('chart-tooltip-row-button'),
		).not.toBeInTheDocument();
	});
});
