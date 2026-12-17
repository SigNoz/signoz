import { useMemo } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Color } from '@signozhq/design-tokens';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useIsDarkMode } from 'hooks/useDarkMode';
import TimeSeries from 'lib/visualization/charts/TimeSeries/TimeSeries';
import { buildBaseConfig } from 'lib/visualization/panels/utils/baseConfigBuilder';
import TooltipCard from 'lib/uPlotV2/components/Tooltip/components/TooltipCard/TooltipCard';
import TimeSeriesTooltip from 'lib/uPlotV2/components/Tooltip/TimeSeriesTooltip';
import {
	LegendPosition,
	type TooltipRenderArgs,
} from 'lib/uPlotV2/components/types';
import { DrawStyle } from 'lib/uPlotV2/config/types';
import type { TooltipHit } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type uPlot from 'uplot';

import { applyOverlayLines, createOverlayLines } from './overlayLinesPlugin';
import type { OverlayLine, OverlayLinesHit } from './types';

interface Deployment {
	service: string;
	version: string;
	/** Seconds. */
	time: number;
	color: string;
}

interface OverlayLinesStoryProps {
	/** 0 turns clustering off; lines at one time still stack. */
	clusterPx: number;
	/** Pills naming the service instead of diamonds. */
	labelled: boolean;
	width: number;
	height: number;
}

const SERVICES: Array<[string, string]> = [
	['frontend', Color.BG_ROBIN_500],
	['checkout', Color.BG_SAKURA_500],
	['payment', Color.BG_AMBER_500],
	['cart', Color.BG_FOREST_500],
];
const STEP_S = 120;
const POINTS = 240;
/** A fixed morning, so the story renders the same on every run. */
const START_S = Date.UTC(2026, 5, 15, 9, 30) / 1000;
const END_S = START_S + (POINTS - 1) * STEP_S;

const at = (hours: number, minutes: number): number =>
	Date.UTC(2026, 5, 15, hours, minutes) / 1000;

const colorOf = (service: string): string =>
	SERVICES.find(([name]) => name === service)?.[1] ?? Color.BG_ROBIN_500;

/** Singles, a trio close enough to cluster, a tight pair, and a same-time stack. */
const DEPLOYMENTS: Deployment[] = [
	{ service: 'frontend', version: '3.8.0', time: at(9, 44) },
	{ service: 'checkout', version: '2.14.0', time: at(10, 21) },
	{ service: 'payment', version: '5.2.1', time: at(12, 38) },
	{ service: 'frontend', version: '3.8.1', time: at(12, 41) },
	{ service: 'cart', version: '1.9.4', time: at(12, 47) },
	{ service: 'cart', version: '1.9.5', time: at(13, 16) },
	{ service: 'frontend', version: '3.9.0', time: at(15, 10) },
	{ service: 'checkout', version: '2.15.0', time: at(16, 5) },
	{ service: 'payment', version: '5.3.0', time: at(16, 5) },
	{ service: 'cart', version: '2.0.0', time: at(16, 5) },
	{ service: 'checkout', version: '2.15.1', time: at(16, 58) },
	{ service: 'payment', version: '5.3.1', time: at(17, 0) },
].map((deployment) => ({ ...deployment, color: colorOf(deployment.service) }));

/** A smooth wander per service, with a dip then a spike after each of its deployments. */
function buildData(): uPlot.AlignedData {
	const timestamps = Array.from(
		{ length: POINTS },
		(_, i) => START_S + i * STEP_S,
	);
	const series = SERVICES.map(([service], seriesIndex) => {
		let seed = (seriesIndex + 1) * 7919;
		const random = (): number => {
			seed = (seed * 1664525 + 1013904223) % 4294967296;
			return seed / 4294967296;
		};
		const deployIndexes = DEPLOYMENTS.filter((d) => d.service === service).map(
			(d) => Math.round((d.time - START_S) / STEP_S),
		);
		let wander = 0;
		let burst = 0;
		return timestamps.map((_, index) => {
			wander = wander * 0.92 + (random() - 0.5) * 6;
			if (deployIndexes.includes(index)) {
				burst -= 25;
			}
			if (deployIndexes.includes(index - 2)) {
				burst += 60;
			}
			burst *= 0.8;
			return Math.max(5, 120 + seriesIndex * 40 + wander + burst);
		});
	});
	return [timestamps, ...series];
}

const DATA = buildData();

const isDeploymentHit = (
	hit: TooltipHit,
): hit is OverlayLinesHit<'deployment', Deployment> =>
	hit.kind === 'deployment';

const formatTime = (time: number): string =>
	new Date(time * 1000).toLocaleTimeString('en-GB', {
		hour: '2-digit',
		minute: '2-digit',
		timeZone: 'UTC',
	});

function OverlayLinesStory({
	clusterPx,
	labelled,
	width,
	height,
}: OverlayLinesStoryProps): JSX.Element {
	const isDarkMode = useIsDarkMode();

	const config = useMemo(() => {
		const builder = buildBaseConfig({
			id: 'overlay-lines-story',
			isDarkMode,
			panelType: PANEL_TYPES.TIME_SERIES,
			yAxisUnit: 'ms',
			minTimeScale: START_S,
			maxTimeScale: END_S,
		});
		SERVICES.forEach(([label, color]) => {
			builder.addSeries({
				scaleKey: 'y',
				drawStyle: DrawStyle.Line,
				label,
				colorMapping: { [label]: color },
				isDarkMode,
				metric: {},
			});
		});

		const lines: OverlayLine<Deployment>[] = DEPLOYMENTS.map((deployment) => ({
			key: `${deployment.service}@${deployment.version}`,
			value: deployment.time,
			color: deployment.color,
			data: deployment,
		}));
		const plugin = createOverlayLines<'deployment', Deployment>({
			kind: 'deployment',
			lines,
			clusterPx: clusterPx > 0 ? clusterPx : undefined,
			label: labelled
				? (members): string =>
						members.length === 1 ? members[0].service : `${members.length} deploys`
				: undefined,
		});
		applyOverlayLines(builder, plugin);
		// Over a line the hit is the deployment; elsewhere it falls back to the series.
		builder.setTooltipHitResolver(plugin.resolveHit);
		return builder;
	}, [isDarkMode, clusterPx, labelled]);

	const renderTooltip = (args: TooltipRenderArgs): React.ReactNode => {
		if (!isDeploymentHit(args.hit)) {
			return (
				<TimeSeriesTooltip {...args} id="overlay-lines-story" yAxisUnit="ms" />
			);
		}
		const { members, isCluster } = args.hit.data;
		const title =
			members.length === 1
				? `${members[0].service} ${members[0].version}`
				: `${members.length} deployments${isCluster ? '' : ' at once'}`;
		return (
			<TooltipCard
				title={title}
				color={members[0].color}
				rows={members.map((member) => ({
					key: `${member.service}@${member.version}`,
					label: `${member.service} ${member.version}`,
					value: formatTime(member.time),
				}))}
				isPinned={args.isPinned}
				testId="deployment-tooltip"
			/>
		);
	};

	return (
		<div style={{ width, padding: 16 }}>
			<TimeSeries
				config={config}
				data={DATA}
				width={width}
				height={height}
				legendConfig={{ position: LegendPosition.BOTTOM }}
				yAxisUnit="ms"
				customTooltip={renderTooltip}
				canPinTooltip
			/>
		</div>
	);
}

const meta = {
	title: 'Charts/Overlay Lines',
	component: OverlayLinesStory,
	parameters: { layout: 'padded' },
	args: {
		clusterPx: 24,
		labelled: false,
		width: 900,
		height: 380,
	},
	argTypes: {
		clusterPx: { control: { type: 'range', min: 0, max: 80, step: 4 } },
	},
} satisfies Meta<OverlayLinesStoryProps>;

export default meta;

type Story = StoryObj<OverlayLinesStoryProps>;

/**
 * Twelve deployments over four services: singles, a trio within 24 px that draws as a
 * ringed cluster, a tight pair, and three at 16:05 that stack into one blended diamond.
 * Hover a line for its tooltip; hover the series for theirs.
 */
export const Deployments: Story = {};

/** Clustering off: the trio and the pair draw as their own lines, only the 16:05 stack remains. */
export const NoClustering: Story = {
	args: { clusterPx: 0 },
};

/** Pills in place of diamonds, naming the service or the count. */
export const Labelled: Story = {
	args: { labelled: true },
};

/** A narrow panel clusters more: the pair and the trio now merge into one. */
export const Narrow: Story = {
	args: { width: 420, height: 260 },
};
