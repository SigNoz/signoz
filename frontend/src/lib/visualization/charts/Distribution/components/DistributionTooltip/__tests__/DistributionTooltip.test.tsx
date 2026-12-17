import { resolveDistributionXAxis } from 'lib/visualization/charts/Distribution/layout';
import { render, screen, userEvent, within } from 'tests/test-utils';

import { DistributionHitKind, type DistributionHit } from '../../../types';
import DistributionTooltip from '../DistributionTooltip';

// Virtuoso only renders a window in jsdom; render every row.
jest.mock('react-virtuoso', () => ({
	Virtuoso: ({
		data,
		itemContent,
		'data-testid': testId,
	}: {
		data: unknown[];
		itemContent: (index: number, item: unknown) => React.ReactNode;
		'data-testid'?: string;
	}): JSX.Element => (
		<div data-testid={testId}>
			{data.map((item, index) => (
				// eslint-disable-next-line react/no-array-index-key
				<div key={index}>{itemContent(index, item)}</div>
			))}
		</div>
	),
}));
import type { DistributionTooltipProps } from '../types';

// Buckets ≤ 10, (10, 20], (20, 40], > 40 in slots [0, 1] … [3, 4].
const xAxis = resolveDistributionXAxis([10, 20, 40]);
const counts = [
	[1, 4, 2, 0],
	[0, 6, 1, 1],
];

/** Over `series` in `bucket`; a group hit is what the config's resolver emits. */
function overBucket(bucket: number, series: number | null): DistributionHit {
	return {
		kind: DistributionHitKind.Bucket,
		key: `bucket:${bucket}`,
		data: { bucket, series },
	};
}

function renderTooltip(
	hit: DistributionHit,
	overrides: Partial<DistributionTooltipProps> = {},
): void {
	render(
		<DistributionTooltip
			id="panel-1"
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
/** In (10, 20], over Other. */
const overOther = (): DistributionHit => overBucket(1, 1);

describe('DistributionTooltip', () => {
	const listRows = (): string[] =>
		within(screen.getByTestId('uplot-tooltip-list'))
			.getAllByTestId('uplot-tooltip-item-content')
			.map((row) => row.textContent ?? '');

	it('names the bucket under the cursor and its total', () => {
		renderTooltip(overBucket(1, 0));

		expect(screen.getByTestId('distribution-tooltip-range')).toHaveTextContent(
			'10 ms – 20 ms',
		);
		expect(screen.getByTestId('distribution-tooltip-total')).toHaveTextContent(
			'10',
		);
	});

	it('puts the hovered group above the list, which runs largest first, with full labels', () => {
		renderTooltip(overBucket(1, 0));

		expect(screen.getByTestId('distribution-tooltip-active')).toHaveTextContent(
			'{service.name="cart"}4',
		);
		expect(listRows()).toStrictEqual([
			'{service.name="checkout"}6',
			'{service.name="cart"}4',
		]);
	});

	it('shows a single group only above the divider, as the time-series tooltip does', () => {
		renderTooltip(overBucket(1, 0), {
			labels: ['A'],
			colors: ['#f00'],
			counts: [counts[0]],
		});

		expect(screen.getByTestId('distribution-tooltip-active')).toHaveTextContent(
			'A4',
		);
		expect(screen.queryByTestId('uplot-tooltip-list')).not.toBeInTheDocument();
	});

	it('keeps every group in the list over an empty bucket, with none active', () => {
		renderTooltip(overBucket(3, null));

		expect(screen.getByTestId('distribution-tooltip-total')).toHaveTextContent(
			'1',
		);
		expect(
			screen.queryByTestId('distribution-tooltip-active'),
		).not.toBeInTheDocument();
		expect(listRows()).toHaveLength(2);
	});

	it('lists the percentiles sharing a line, estimates and overflow apart', () => {
		renderTooltip({
			kind: DistributionHitKind.Percentile,
			key: 'percentile:0',
			data: {
				members: [
					{ percentile: 90, value: 38, axisValue: 3.9, isOverflow: false },
					{ percentile: 99, value: 40, axisValue: 4, isOverflow: true },
				],
				isCluster: false,
			},
		});

		expect(
			screen.getByTestId('distribution-percentile-tooltip-title'),
		).toHaveTextContent('p90+');
		expect(
			screen
				.getAllByTestId('distribution-percentile-tooltip-row')
				.map((row) => row.textContent),
		).toStrictEqual(['p90≈ 38 ms', 'p99> 40 ms']);
		expect(screen.queryByTestId('distribution-tooltip')).not.toBeInTheDocument();
	});

	it('lists the groups Other sums while Other is hovered', () => {
		renderTooltip(overOther(), withOther);

		expect(screen.getByTestId('distribution-tooltip-active')).toHaveTextContent(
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

		expect(screen.getByTestId('grouped-tooltip-footer')).toHaveTextContent(
			'Click a series to drilldown',
		);
		await userEvent
			.setup()
			.click(screen.getAllByTestId('uplot-tooltip-item-button')[1]);

		expect(dismiss).toHaveBeenCalledTimes(1);
		expect(onOtherMemberClick).toHaveBeenCalledWith(5, { x: 0, y: 0 });
	});

	it('asks for a click on Other to pin it before a group can be picked', () => {
		renderTooltip(overOther(), {
			...withOther,
			onOtherMemberClick: jest.fn(),
		});

		expect(screen.getByTestId('grouped-tooltip-footer')).toHaveTextContent(
			'Click to pin, then pick a series',
		);
		expect(
			screen.queryByTestId('uplot-tooltip-item-button'),
		).not.toBeInTheDocument();
	});
});
