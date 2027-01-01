import {
	DashboardtypesFillModeDTO,
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

const LINE_PATHS: Record<DashboardtypesLineInterpolationDTO, string> = {
	[DashboardtypesLineInterpolationDTO.linear]: 'M1 13 L12 4 L23 9 L35 3',
	[DashboardtypesLineInterpolationDTO.spline]:
		'M1 13 C6 13 7 4 12 4 S18 9 23 9 S30 3 35 3',
	[DashboardtypesLineInterpolationDTO.step_before]: 'M1 14 V4 H12 V9 H23 V3 H35',
	[DashboardtypesLineInterpolationDTO.step_after]: 'M1 14 H12 V4 H23 V9 H35 V3',
};

const FILL_OPACITY: Record<DashboardtypesFillModeDTO, number> = {
	[DashboardtypesFillModeDTO.none]: 0,
	[DashboardtypesFillModeDTO.solid]: 0.4,
	[DashboardtypesFillModeDTO.gradient]: 0.18,
};

interface QuerySampleProps {
	appearance: PanelChartAppearanceSlice;
	color?: string;
}

/** A small line in the style a query is drawn in. */
function QuerySample({
	appearance: {
		lineStyle,
		lineInterpolation = DashboardtypesLineInterpolationDTO.spline,
		fillMode = DashboardtypesFillModeDTO.none,
	},
	color = 'var(--l2-foreground)',
}: QuerySampleProps): JSX.Element {
	const line = LINE_PATHS[lineInterpolation];
	return (
		<svg width={36} height={17} viewBox="0 0 36 17" fill="none" aria-hidden>
			<path
				d={`${line} V17 H1 Z`}
				fill={color}
				fillOpacity={FILL_OPACITY[fillMode]}
			/>
			<path
				d={line}
				stroke={color}
				strokeWidth={2}
				strokeDasharray={
					lineStyle === DashboardtypesLineStyleDTO.dashed ? '4 3' : undefined
				}
			/>
		</svg>
	);
}

export default QuerySample;
