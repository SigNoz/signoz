import { resolveTimeSeriesLegendSeries } from '../../utils/legendSeries';
import {
	SectionKind,
	ThresholdAxisPicker,
	ThresholdVariant,
	type SectionConfig,
} from '../../types/sections';

export const sections: SectionConfig[] = [
	{
		kind: SectionKind.Visualization,
		controls: { switchPanelKind: true, timePreference: true, fillSpans: true },
	},
	{ kind: SectionKind.Formatting, controls: { unit: true, decimals: true } },
	{
		kind: SectionKind.Axes,
		controls: {
			minMax: true,
			logScale: true,
			side: true,
			secondary: true,
			secondaryAppearance: true,
		},
	},
	{
		kind: SectionKind.Legend,
		controls: { position: true, colors: resolveTimeSeriesLegendSeries },
	},
	{
		kind: SectionKind.ChartAppearance,
		controls: {
			lineStyle: true,
			lineInterpolation: true,
			fillMode: true,
			showPoints: true,
			spanGaps: true,
		},
	},
	{
		kind: SectionKind.Thresholds,
		controls: {
			variant: ThresholdVariant.LABEL,
			axis: ThresholdAxisPicker.SECONDARY,
		},
	},
	{ kind: SectionKind.ContextLinks },
];
