import { type ReactNode, useMemo } from 'react';
import ChartTooltip from 'lib/visualization/tooltip/ChartTooltip';
import type { TooltipModel } from 'lib/visualization/tooltip/types';

import type { GeoMapDatum, GeoMapSizeMetric } from '../../types';
import { buildTooltipStats } from './tooltipStats';

interface GeoMapTooltipProps {
	datum: GeoMapDatum;
	name: string;
	color: string | null;
	formatValue: (value: number) => string;
	valueLabel?: string;
	sizeMetric?: GeoMapSizeMetric;
	/** Shown under the name in place of the code, e.g. a point's coordinates. */
	place?: string;
	/** What a click does, shown until the card is pinned. */
	hint?: string;
	isPinned: boolean;
	/** Docked under a pinned card: the place's actions. */
	actions?: ReactNode;
}

/** A region's or point's card, drawn by the same tooltip as the charts. */
export default function GeoMapTooltip({
	datum,
	name,
	color,
	formatValue,
	valueLabel,
	sizeMetric,
	place,
	hint,
	isPinned,
	actions,
}: GeoMapTooltipProps): JSX.Element {
	const model = useMemo(
		(): TooltipModel => ({
			header: {
				title: name,
				color: color ?? undefined,
				subtitle: place ?? datum.code,
			},
			sections: [
				{
					id: 'values',
					rows: [
						{
							id: 'value',
							label: valueLabel ?? 'Value',
							value: formatValue(datum.value),
						},
						...buildTooltipStats({ datum, sizeMetric }).map((stat) => ({
							id: `stat-${stat.label}`,
							label: stat.label,
							value: stat.value,
						})),
					],
				},
			],
			footer: hint && !isPinned ? { hint } : undefined,
		}),
		[
			datum,
			name,
			color,
			formatValue,
			valueLabel,
			sizeMetric,
			place,
			hint,
			isPinned,
		],
	);

	return (
		<ChartTooltip
			model={model}
			isPinned={isPinned}
			canPin={false}
			actions={actions}
			testId="geo-map-tooltip"
		/>
	);
}
