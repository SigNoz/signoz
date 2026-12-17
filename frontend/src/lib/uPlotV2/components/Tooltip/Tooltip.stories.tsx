import type { Meta, StoryObj } from '@storybook/react-vite';
import TooltipFooter from 'lib/visualization/panels/components/TooltipFooter';
import type uPlot from 'uplot';

import type { TooltipContentItem } from '../types';
import Tooltip from './Tooltip';

const SERIES: Array<[string, string, number]> = [
	['payments-api / authorization time', '#E8B752', 53.2],
	['api-gateway / request latency', '#4D6BD8', 74.1],
	['checkout-worker / event loop lag', '#84B270', 47.6],
	['catalog-service / CPU utilization', '#EB9E40', 62.2],
	['identity-provider / active sessions', '#D58998', 13.9],
	['billing-queue / processing delay', '#8278D5', 25.2],
	['search-indexer / document throughput', '#E69C6F', 33.3],
	['edge-proxy / upstream response time', '#3CB4DA', 42.3],
	['order-service / error budget burn', '#F24769', 55.6],
	['postgres-primary / connection pool', '#D4694A', 47.1],
	['redis-cache / command latency', '#25E192', 40.1],
	['notification-worker / delivery rate', '#5BA2D6', 31.4],
];

/** A fixed morning in UTC, two minutes apart, so the header reads the same on every run. */
const START_S = Date.UTC(2026, 11, 17, 11, 50) / 1000;
const plot = {
	data: [[START_S, START_S + 120, START_S + 240], [], []],
	cursor: { idx: 0 },
	series: [],
} as unknown as uPlot;

interface TooltipStoryProps {
	rows: number;
	/** Index of the hovered series; the row floats to the top. */
	activeRow: number;
	isPinned: boolean;
	canDrilldown: boolean;
	longLabels: boolean;
	/** Docked: a stand-in for the panel's drilldown actions under the list. */
	withActions: boolean;
}

function buildContent({
	rows,
	activeRow,
	longLabels,
}: TooltipStoryProps): TooltipContentItem[] {
	return Array.from({ length: rows }, (_, index) => {
		const [label, color, value] = SERIES[index % SERIES.length];
		return {
			label: longLabels
				? `{service.name="${label.split(' / ')[0]}", k8s.pod.name="${label.split(' / ')[0]}-7d9f8b6c5-x${index}", deployment.environment="production"}`
				: label,
			value,
			tooltipValue: `${value.toFixed(1)}%`,
			color,
			isActive: index === activeRow,
		};
	});
}

function TooltipStory(props: TooltipStoryProps): JSX.Element {
	return (
		<div style={{ width: 390 }}>
			<Tooltip
				id="tooltip-story"
				uPlotInstance={plot}
				hit={{ kind: 'series', key: 'series', data: {} }}
				dataIndexes={[]}
				seriesIndex={props.activeRow}
				isPinned={props.isPinned}
				dismiss={(): void => {}}
				viaSync={false}
				timezone={{ value: 'UTC', name: 'UTC', offset: '0', searchIndex: '0' }}
				content={buildContent(props)}
				renderTooltipActions={
					props.withActions
						? ({ seriesLabel }): JSX.Element => (
								<div
									style={{
										padding: 8,
										borderTop: '1px solid var(--l2-border)',
										fontSize: 12,
										color: 'var(--muted-foreground)',
									}}
								>
									Actions for {seriesLabel} render here
								</div>
							)
						: undefined
				}
				renderTooltipFooter={({ isPinned, dismiss }): JSX.Element => (
					<TooltipFooter
						id="tooltip-story"
						isPinned={isPinned}
						canDrilldown={props.canDrilldown}
						dismiss={dismiss}
					/>
				)}
			/>
		</div>
	);
}

const meta = {
	title: 'Charts/Tooltip',
	component: TooltipStory,
	parameters: { layout: 'padded' },
	args: {
		rows: 8,
		activeRow: 0,
		isPinned: false,
		canDrilldown: true,
		longLabels: false,
		withActions: false,
	},
	argTypes: {
		rows: { control: { type: 'range', min: 1, max: 40, step: 1 } },
		activeRow: { control: { type: 'range', min: 0, max: 39, step: 1 } },
	},
} satisfies Meta<TooltipStoryProps>;

export default meta;

type Story = StoryObj<TooltipStoryProps>;

/** Hovering: the window, the hovered series first and tinted, the rest receding. */
export const Hover: Story = {};

/** The hovered series is not the largest; it still floats to the top. */
export const ActiveInTheMiddle: Story = {
	args: { activeRow: 4 },
};

/** Pinned: the badge in the header and the unpin hints in the footer. */
export const Pinned: Story = {
	args: { isPinned: true },
};

/** Docked by a click: the filter above the list, rows that move the focus, the actions below. */
export const Docked: Story = {
	args: { isPinned: true, withActions: true, rows: 12 },
};

/** Forty series: the list scrolls within its height. */
export const ManyRows: Story = {
	args: { rows: 40 },
};

/** Group-by labels wrap to three lines; the value never squeezes them mid-word. */
export const LongLabels: Story = {
	args: { longLabels: true, rows: 4 },
};

/** A panel that cannot drill: only the pin hint remains. */
export const NoDrilldown: Story = {
	args: { canDrilldown: false },
};
