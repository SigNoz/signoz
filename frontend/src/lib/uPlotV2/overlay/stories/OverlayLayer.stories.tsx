import { useMemo } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useIsDarkMode } from 'hooks/useDarkMode';
import {
	LegendPosition,
	type TooltipRenderArgs,
} from 'lib/uPlotV2/components/types';
import { DrawStyle } from 'lib/uPlotV2/config/types';
import TimeSeries from 'lib/visualization/charts/TimeSeries/TimeSeries';
import { buildBaseConfig } from 'lib/visualization/panels/utils/baseConfigBuilder';
import SeriesTooltip from 'lib/visualization/tooltip/SeriesTooltip';

import OverlayLayer from '../OverlayLayer';
import type { OverlayItem } from '../types';

const START = Date.UTC(2026, 11, 1, 9) / 1000;
const MINUTE = 60;
const POINTS = 120;

const TIMESTAMPS = Array.from(
	{ length: POINTS },
	(_, index) => START + index * MINUTE,
);
const LATENCY = TIMESTAMPS.map(
	(_, index) => 240 + 60 * Math.sin(index / 9) + 20 * Math.sin(index / 2),
);

const deployment = (
	name: string,
	minute: number,
	color: string,
): OverlayItem<string> => ({
	key: name,
	at: START + minute * MINUTE,
	color,
	data: name,
});

/** Three close together, two at the same minute, one alone. */
const DEPLOYMENTS: OverlayItem<string>[] = [
	deployment('checkout', 30, 'var(--bg-robin-400)'),
	deployment('cart', 31, 'var(--bg-amber-400)'),
	deployment('payments', 32, 'var(--bg-forest-400)'),
	deployment('frontend', 70, 'var(--bg-robin-400)'),
	deployment('search', 70, 'var(--bg-amber-400)'),
	deployment('ads', 100, 'var(--bg-forest-400)'),
];

const INCIDENTS: OverlayItem<string>[] = [
	{
		key: 'alert',
		from: START + 20 * MINUTE,
		to: START + 45 * MINUTE,
		color: 'var(--bg-cherry-400)',
		data: 'High latency',
	},
	{
		key: 'downtime',
		from: START + 80 * MINUTE,
		to: START + 100 * MINUTE,
		color: 'var(--callout-warning-title)',
		data: 'Planned downtime',
	},
];

interface OverlayStoryProps {
	items: OverlayItem<string>[];
	/** Marks closer than this merge; 0 only stacks marks at the same minute. */
	clusterPx: number;
	showLabels: boolean;
	shouldDimOnHover: boolean;
}

function OverlayStory({
	items,
	clusterPx,
	showLabels,
	shouldDimOnHover,
}: OverlayStoryProps): JSX.Element {
	const isDarkMode = useIsDarkMode();

	const config = useMemo(() => {
		const builder = buildBaseConfig({
			id: 'overlay-story',
			isDarkMode,
			panelType: PANEL_TYPES.TIME_SERIES,
			yAxisUnit: 'ms',
			minTimeScale: START,
			maxTimeScale: START + (POINTS - 1) * MINUTE,
		});
		builder.addSeries({
			scaleKey: 'y',
			label: 'p99 latency',
			drawStyle: DrawStyle.Line,
			colorMapping: {},
			isDarkMode,
		});
		return builder;
	}, [isDarkMode]);

	return (
		<TimeSeries
			config={config}
			data={[TIMESTAMPS, LATENCY]}
			width={800}
			height={360}
			yAxisUnit="ms"
			legendConfig={{ position: LegendPosition.BOTTOM }}
			customTooltip={(args: TooltipRenderArgs): JSX.Element | null =>
				args.hit.kind === 'story' ? null : (
					<SeriesTooltip {...args} yAxisUnit="ms" />
				)
			}
		>
			<OverlayLayer
				config={config}
				kind="story"
				items={items}
				clusterPx={clusterPx}
				label={showLabels ? (members): string => members.join(', ') : undefined}
				shouldDimOnHover={shouldDimOnHover}
			/>
		</TimeSeries>
	);
}

const meta = {
	title: 'Charts/Overlay Layer',
	component: OverlayStory,
	parameters: { layout: 'padded' },
	// Only a hovered mark moves, so a capture stays still.
	globals: { motion: 'live' },
	args: {
		items: DEPLOYMENTS,
		clusterPx: 0,
		showLabels: false,
		shouldDimOnHover: true,
	},
	argTypes: {
		items: { control: false },
		clusterPx: { control: { type: 'range', min: 0, max: 60, step: 2 } },
	},
} satisfies Meta<OverlayStoryProps>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Marks close on screen merge into one badge with a count; same-minute marks stack. */
export const Clusters: Story = { args: { clusterPx: 24 } };

/** Bands between two times, each named at both ends. */
export const Ranges: Story = { args: { items: INCIDENTS, showLabels: true } };
