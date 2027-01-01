import {
	DashboardtypesAxisSideDTO,
	DashboardtypesComparisonOperatorDTO,
	DashboardtypesFillModeDTO,
	DashboardtypesHeatmapYScaleDTO,
	DashboardtypesLegendPositionDTO,
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
	type DashboardtypesPanelSpecDTO,
	DashboardtypesStackModeDTO,
	DashboardtypesThresholdAxisDTO,
	DashboardtypesThresholdFormatDTO,
	DashboardtypesTimePreferenceDTO,
	TelemetrytypesSignalDTO,
} from 'api/generated/services/sigNoz.schemas';

import { DEFAULT_BAR_COLOR } from '../../../PanelEditor/ConfigPane/sections/AppearanceSection/barColorOptions';
import { defaultColumnsForSignal } from '../../../PanelEditor/ListColumnsEditor/selectFields';
import { sections as areaSections } from '../../kinds/AreaChartPanel/sections';
import { sections as barSections } from '../../kinds/BarChartPanel/sections';
import { sections as distributionSections } from '../../kinds/DistributionPanel/sections';
import { sections as geoMapSections } from '../../kinds/GeoMapPanel/sections';
import { sections as heatmapSections } from '../../kinds/HeatmapPanel/sections';
import { sections as listSections } from '../../kinds/ListPanel/sections';
import { sections as timeSeriesSections } from '../../kinds/TimeSeriesPanel/sections';
import {
	SectionKind,
	ThresholdAxisPicker,
	ThresholdVariant,
	type SectionConfig,
} from '../../types/sections';
import { secondaryAxisOf } from '../axes/__tests__/fixtures';
import { buildPluginSpec } from '../buildPluginSpec';

jest.mock('../../../PanelEditor/ListColumnsEditor/selectFields', () => ({
	defaultColumnsForSignal: jest.fn(),
}));

const mockDefaultColumnsForSignal =
	defaultColumnsForSignal as unknown as jest.Mock;

/** A panel spec carrying the plugin.spec a seed reads; the rest of the shape is irrelevant. */
function oldSpecWith(
	pluginSpec: unknown,
	queries: unknown[] = [],
): DashboardtypesPanelSpecDTO {
	return {
		display: { name: 'Panel' },
		plugin: { kind: 'signoz/TimeSeriesPanel', spec: pluginSpec },
		queries,
	} as unknown as DashboardtypesPanelSpecDTO;
}

function builderQueryNamed(name: string): unknown {
	return {
		spec: {
			plugin: {
				kind: 'signoz/BuilderQuery',
				spec: { name, aggregations: [{ expression: 'count()' }] },
			},
		},
	};
}

function compositeQueryWith(envelopes: unknown[]): unknown {
	return {
		spec: {
			plugin: { kind: 'signoz/CompositeQuery', spec: { queries: envelopes } },
		},
	};
}

beforeEach(() => {
	jest.clearAllMocks();
	mockDefaultColumnsForSignal.mockReturnValue([]);
});

describe('buildPluginSpec', () => {
	describe('folding mechanism', () => {
		it('returns an empty spec for no sections', () => {
			expect(buildPluginSpec([])).toStrictEqual({});
		});

		it('seeds nothing for sections with no seed (Buckets, ContextLinks)', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Buckets, controls: { count: true, width: true } },
				{ kind: SectionKind.ContextLinks },
			];
			expect(buildPluginSpec(sections)).toStrictEqual({});
		});

		it('omits the key entirely when a seed produces an empty slice (never key: undefined)', () => {
			const result = buildPluginSpec([
				{ kind: SectionKind.Legend, controls: { colors: (): [] => [] } },
			]);

			expect(result).toStrictEqual({});
			expect(result).not.toHaveProperty('legend');
		});

		it('composes defaults and carried config from several sections in one pass', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Visualization,
					controls: { switchPanelKind: true, timePreference: true },
				},
				{ kind: SectionKind.Legend, controls: { position: true } },
				{ kind: SectionKind.Formatting, controls: { unit: true, decimals: true } },
			];
			const oldSpec = oldSpecWith({
				formatting: { unit: 'ms', decimalPrecision: 2 },
			});

			expect(buildPluginSpec(sections, { oldSpec })).toStrictEqual({
				visualization: {
					timePreference: DashboardtypesTimePreferenceDTO.global_time,
				},
				legend: { position: DashboardtypesLegendPositionDTO.bottom },
				formatting: { unit: 'ms', decimalPrecision: 2 },
			});
		});
	});

	describe('visualization / legend seeds', () => {
		it('seeds visualization global_time and legend bottom when those controls are on', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Visualization,
					controls: { switchPanelKind: true, timePreference: true },
				},
				{ kind: SectionKind.Legend, controls: { position: true } },
			];
			expect(buildPluginSpec(sections)).toStrictEqual({
				visualization: {
					timePreference: DashboardtypesTimePreferenceDTO.global_time,
				},
				legend: { position: DashboardtypesLegendPositionDTO.bottom },
			});
		});

		it('seeds neither when their defaulting controls are absent', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Visualization, controls: { switchPanelKind: true } },
				{ kind: SectionKind.Legend, controls: { colors: (): [] => [] } },
			];
			expect(buildPluginSpec(sections)).toStrictEqual({});
		});

		it('carries old timePreference / stacking / fillSpans the target declares', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Visualization,
					controls: {
						switchPanelKind: true,
						timePreference: true,
						stacking: true,
						fillSpans: true,
					},
				},
			];
			const oldSpec = oldSpecWith({
				visualization: {
					timePreference: DashboardtypesTimePreferenceDTO.last_6_hr,
					stackedBarChart: true,
					fillSpans: true,
				},
			});

			expect(buildPluginSpec(sections, { oldSpec }).visualization).toStrictEqual({
				timePreference: DashboardtypesTimePreferenceDTO.last_6_hr,
				stackedBarChart: true,
				fillSpans: true,
			});
		});

		it('drops visualization fields the target does not declare (Bar → TimeSeries)', () => {
			// TimeSeries has no stacking control, so Bar's stackedBarChart must not carry.
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Visualization,
					controls: { switchPanelKind: true, timePreference: true, fillSpans: true },
				},
			];
			const oldSpec = oldSpecWith({
				visualization: { stackedBarChart: true },
			});

			expect(buildPluginSpec(sections, { oldSpec }).visualization).toStrictEqual({
				timePreference: DashboardtypesTimePreferenceDTO.global_time,
			});
		});

		it('translates Bar stacking into an Area stack mode', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Visualization,
					controls: { switchPanelKind: true, stackMode: true },
				},
			];
			const oldSpec = oldSpecWith({ visualization: { stackedBarChart: true } });

			expect(buildPluginSpec(sections, { oldSpec }).visualization).toStrictEqual({
				stack: DashboardtypesStackModeDTO.normal,
			});
		});

		it('translates an Area stack mode into Bar stacking, collapsing percent', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Visualization,
					controls: { switchPanelKind: true, stacking: true },
				},
			];

			const fromPercent = oldSpecWith({
				visualization: { stack: DashboardtypesStackModeDTO.percent },
			});
			expect(
				buildPluginSpec(sections, { oldSpec: fromPercent }).visualization,
			).toStrictEqual({ stackedBarChart: true });

			const fromNone = oldSpecWith({
				visualization: { stack: DashboardtypesStackModeDTO.none },
			});
			expect(
				buildPluginSpec(sections, { oldSpec: fromNone }).visualization,
			).toStrictEqual({ stackedBarChart: false });
		});

		it('defaults a stack-mode kind to normal when there is nothing to carry', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Visualization,
					controls: { switchPanelKind: true, stackMode: true },
				},
			];

			expect(buildPluginSpec(sections).visualization).toStrictEqual({
				stack: DashboardtypesStackModeDTO.normal,
			});
			expect(
				buildPluginSpec(sections, { oldSpec: oldSpecWith({}) }).visualization,
			).toStrictEqual({ stack: DashboardtypesStackModeDTO.normal });
		});

		it('carries an Area stack mode unchanged between Area panels', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Visualization,
					controls: { switchPanelKind: true, stackMode: true },
				},
			];
			const oldSpec = oldSpecWith({
				visualization: { stack: DashboardtypesStackModeDTO.percent },
			});

			expect(buildPluginSpec(sections, { oldSpec }).visualization).toStrictEqual({
				stack: DashboardtypesStackModeDTO.percent,
			});
		});

		it('seeds no stacking field when the target declares neither control', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Visualization, controls: { switchPanelKind: true } },
			];
			const oldSpec = oldSpecWith({
				visualization: {
					stackedBarChart: true,
					stack: DashboardtypesStackModeDTO.percent,
				},
			});

			expect(buildPluginSpec(sections, { oldSpec })).toStrictEqual({});
		});

		it('carries old legend position but never customColors', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Legend,
					controls: { position: true, colors: (): [] => [] },
				},
			];
			const oldSpec = oldSpecWith({
				legend: {
					position: DashboardtypesLegendPositionDTO.right,
					customColors: { 'series-a': '#F1575F' },
				},
			});

			expect(buildPluginSpec(sections, { oldSpec }).legend).toStrictEqual({
				position: DashboardtypesLegendPositionDTO.right,
			});
		});
	});

	describe('axes seed (carry, gated by controls)', () => {
		it('carries softMin/softMax/isLogScale when the kind declares both controls', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Axes, controls: { minMax: true, logScale: true } },
			];
			const oldSpec = oldSpecWith({
				axes: { softMin: 0, softMax: 100, isLogScale: true },
			});

			expect(buildPluginSpec(sections, { oldSpec }).axes).toStrictEqual({
				softMin: 0,
				softMax: 100,
				isLogScale: true,
			});
		});

		it('carries only the fields the target controls declare', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Axes, controls: { logScale: true } },
			];
			const oldSpec = oldSpecWith({
				axes: { softMin: 0, softMax: 100, isLogScale: true },
			});

			expect(buildPluginSpec(sections, { oldSpec }).axes).toStrictEqual({
				isLogScale: true,
			});
		});

		it('carries the primary side and title with the side control', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Axes, controls: { side: true } },
			];
			const oldSpec = oldSpecWith({
				axes: { side: DashboardtypesAxisSideDTO.right, label: 'Traffic' },
			});

			expect(buildPluginSpec(sections, { oldSpec }).axes).toStrictEqual({
				side: DashboardtypesAxisSideDTO.right,
				label: 'Traffic',
			});
		});

		it('carries only the y scale, dropping fields a scatter y axis adds', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Axes, controls: { y: true } },
			];
			const oldSpec = oldSpecWith({
				axes: { y: { label: 'Latency', softMin: 0, softMax: 100 } },
			});

			expect(buildPluginSpec(sections, { oldSpec }).axes).toStrictEqual({
				y: { scale: DashboardtypesHeatmapYScaleDTO.auto },
			});
		});

		it('skips null soft bounds and seeds nothing on a new panel or empty axes', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Axes, controls: { minMax: true, logScale: true } },
			];
			expect(buildPluginSpec(sections)).toStrictEqual({});
			expect(
				buildPluginSpec(sections, {
					oldSpec: oldSpecWith({ axes: { softMin: null, softMax: null } }),
				}),
			).toStrictEqual({});
		});

		it.each([
			['Bar', barSections, DashboardtypesStackModeDTO.normal],
			['Area', areaSections, DashboardtypesStackModeDTO.percent],
		])(
			'carries a secondary axis to %s, its percent stack only where the kind offers one',
			(_kind, sections, expectedStack) => {
				const axis = secondaryAxisOf({
					id: 'x',
					stack: DashboardtypesStackModeDTO.percent,
				});
				const { axes } = buildPluginSpec(sections, {
					oldSpec: oldSpecWith({ axes: { secondary: [axis] } }),
				});

				expect(axes?.secondary).toStrictEqual([{ ...axis, stack: expectedStack }]);
			},
		);
	});

	describe('appearance seed', () => {
		const sections: SectionConfig[] = [
			{
				kind: SectionKind.Appearance,
				controls: { showRank: true, showShare: true, barColor: true },
			},
		];

		it('carries the toggles and bar color across a switch between kinds that declare them', () => {
			const oldSpec = oldSpecWith({
				appearance: { showRank: true, showShare: false, barColor: '#00C853' },
			});

			expect(buildPluginSpec(sections, { oldSpec }).appearance).toStrictEqual({
				barColor: '#00C853',
				showRank: true,
				showShare: false,
			});
		});

		it('seeds only the default bar color for a new panel, where unset toggles read as off', () => {
			expect(buildPluginSpec(sections)).toStrictEqual({
				appearance: { barColor: DEFAULT_BAR_COLOR },
			});
		});
	});

	describe('chartAppearance seed', () => {
		it('seeds a new distribution with the stack and percentiles the server writes', () => {
			const spec = buildPluginSpec(distributionSections);

			expect(spec.visualization?.stack).toBe(DashboardtypesStackModeDTO.normal);
			expect(spec.chartAppearance?.percentiles).toStrictEqual({
				enabled: true,
				values: [50, 90, 99],
			});
		});

		it("carries a distribution's percentiles across a switch", () => {
			const percentiles = { enabled: false, values: [75] };
			const spec = buildPluginSpec(distributionSections, {
				oldSpec: oldSpecWith({ chartAppearance: { percentiles } }),
			});

			expect(spec.chartAppearance?.percentiles).toStrictEqual(percentiles);
		});

		it('seeds only the declared defaulting controls', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.ChartAppearance,
					controls: { lineStyle: true, fillMode: true },
				},
			];
			expect(buildPluginSpec(sections).chartAppearance).toStrictEqual({
				lineStyle: DashboardtypesLineStyleDTO.solid,
				fillMode: DashboardtypesFillModeDTO.none,
			});
		});

		it('seeds nothing when only non-defaulting controls are declared (showPoints/spanGaps)', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.ChartAppearance,
					controls: { showPoints: true, spanGaps: true },
				},
			];
			expect(buildPluginSpec(sections)).toStrictEqual({});
		});

		it('defaults fillMode to solid for a kind that offers fill opacity', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.ChartAppearance,
					controls: { fillMode: true, fillOpacity: true },
				},
			];
			expect(buildPluginSpec(sections).chartAppearance).toStrictEqual({
				fillMode: DashboardtypesFillModeDTO.solid,
			});
		});

		// `none` is absent from the AreaFillMode wire enum, so carrying it would fail the save.
		it('coerces an unfilled source fillMode to solid for a filled kind', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.ChartAppearance,
					controls: { fillMode: true, fillOpacity: true },
				},
			];
			const oldSpec = oldSpecWith({
				chartAppearance: { fillMode: DashboardtypesFillModeDTO.none },
			});

			expect(buildPluginSpec(sections, { oldSpec }).chartAppearance).toStrictEqual(
				{
					fillMode: DashboardtypesFillModeDTO.solid,
				},
			);
		});

		it('carries a filled source fillMode unchanged', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.ChartAppearance,
					controls: { fillMode: true, fillOpacity: true },
				},
			];
			const oldSpec = oldSpecWith({
				chartAppearance: { fillMode: DashboardtypesFillModeDTO.gradient },
			});

			expect(buildPluginSpec(sections, { oldSpec }).chartAppearance).toStrictEqual(
				{
					fillMode: DashboardtypesFillModeDTO.gradient,
				},
			);
		});

		// TimeSeries keeps all three modes, so an Area -> TimeSeries switch needs no coercion.
		it('leaves fillMode alone for a kind that can be unfilled', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.ChartAppearance, controls: { fillMode: true } },
			];
			const oldSpec = oldSpecWith({
				chartAppearance: { fillMode: DashboardtypesFillModeDTO.none },
			});

			expect(buildPluginSpec(sections, { oldSpec }).chartAppearance).toStrictEqual(
				{
					fillMode: DashboardtypesFillModeDTO.none,
				},
			);
		});

		it('carries fillOpacity only when the target declares it, including 0', () => {
			const withOpacity: SectionConfig[] = [
				{
					kind: SectionKind.ChartAppearance,
					controls: { fillMode: true, fillOpacity: true },
				},
			];
			const withoutOpacity: SectionConfig[] = [
				{ kind: SectionKind.ChartAppearance, controls: { fillMode: true } },
			];
			const oldSpec = oldSpecWith({
				chartAppearance: {
					fillMode: DashboardtypesFillModeDTO.gradient,
					fillOpacity: 0,
				},
			});

			expect(
				buildPluginSpec(withOpacity, { oldSpec }).chartAppearance,
			).toStrictEqual({
				fillMode: DashboardtypesFillModeDTO.gradient,
				fillOpacity: 0,
			});
			expect(
				buildPluginSpec(withoutOpacity, { oldSpec }).chartAppearance,
			).toStrictEqual({ fillMode: DashboardtypesFillModeDTO.gradient });
		});

		it('converts each query override to the kind, without seeding defaults into it', () => {
			const oldSpec = oldSpecWith({
				chartAppearance: {
					queries: {
						A: { fillMode: DashboardtypesFillModeDTO.none, showPoints: false },
						B: {
							lineStyle: DashboardtypesLineStyleDTO.dashed,
							fillOpacity: 0.2,
						},
					},
				},
			});

			expect(
				buildPluginSpec(areaSections, { oldSpec }).chartAppearance?.queries,
			).toStrictEqual({
				A: { fillMode: DashboardtypesFillModeDTO.solid, showPoints: false },
				B: { lineStyle: DashboardtypesLineStyleDTO.dashed, fillOpacity: 0.2 },
			});
			expect(
				buildPluginSpec(timeSeriesSections, { oldSpec }).chartAppearance?.queries,
			).toStrictEqual({
				A: { fillMode: DashboardtypesFillModeDTO.none, showPoints: false },
				B: { lineStyle: DashboardtypesLineStyleDTO.dashed },
			});
			expect(
				buildPluginSpec(barSections, { oldSpec }).chartAppearance,
			).toBeUndefined();
		});

		it('carries old values over the defaults, gated by the declared controls', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.ChartAppearance,
					controls: { lineStyle: true, lineInterpolation: true, showPoints: true },
				},
			];
			const oldSpec = oldSpecWith({
				chartAppearance: {
					lineStyle: DashboardtypesLineStyleDTO.dashed,
					fillMode: DashboardtypesFillModeDTO.gradient,
					showPoints: false,
				},
			});

			expect(buildPluginSpec(sections, { oldSpec }).chartAppearance).toStrictEqual(
				{
					lineStyle: DashboardtypesLineStyleDTO.dashed,
					lineInterpolation: DashboardtypesLineInterpolationDTO.spline,
					showPoints: false,
				},
			);
		});
	});

	describe('formatting seed (carry, gated by controls)', () => {
		it('carries unit + decimalPrecision when the kind declares both', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Formatting, controls: { unit: true, decimals: true } },
			];
			const oldSpec = oldSpecWith({
				formatting: { unit: 'ms', decimalPrecision: 3 },
			});

			expect(buildPluginSpec(sections, { oldSpec }).formatting).toStrictEqual({
				unit: 'ms',
				decimalPrecision: 3,
			});
		});

		it('drops the panel-wide unit when no column keys are derivable (TimeSeries → Table, no queries)', () => {
			// Table formatting has columnUnits + decimals only; carrying unit breaks the save.
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Formatting,
					controls: { decimals: true, columnUnits: true },
				},
			];
			const oldSpec = oldSpecWith({
				formatting: { unit: 'ms', decimalPrecision: 2 },
			});

			expect(buildPluginSpec(sections, { oldSpec }).formatting).toStrictEqual({
				decimalPrecision: 2,
			});
		});

		it('fans the panel-wide unit out to every value column (TimeSeries → Table)', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Formatting,
					controls: { decimals: true, columnUnits: true },
				},
			];
			const oldSpec = oldSpecWith(
				{ formatting: { unit: 'ms', decimalPrecision: 2 } },
				[
					compositeQueryWith([
						{
							type: 'builder_query',
							spec: {
								name: 'A',
								aggregations: [{ expression: 'count()' }, { expression: 'sum(bytes)' }],
							},
						},
						{
							type: 'builder_query',
							spec: { name: 'B', aggregations: [{ expression: 'count()' }] },
						},
					]),
				],
			);

			expect(buildPluginSpec(sections, { oldSpec }).formatting).toStrictEqual({
				decimalPrecision: 2,
				columnUnits: {
					'A.count()': 'ms',
					'A.sum(bytes)': 'ms',
					B: 'ms',
				},
			});
		});

		it('carries per-column units between kinds that both key them by column (Table ↔ Scatter Plot)', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Formatting,
					controls: { decimals: true, columnUnits: true },
				},
			];
			const oldSpec = oldSpecWith(
				{
					formatting: {
						columnUnits: { 'A.count()': 'short', 'A.p99(duration_nano)': 'ns' },
						decimalPrecision: 1,
					},
				},
				[builderQueryNamed('A')],
			);

			expect(buildPluginSpec(sections, { oldSpec }).formatting).toStrictEqual({
				decimalPrecision: 1,
				columnUnits: { 'A.count()': 'short', 'A.p99(duration_nano)': 'ns' },
			});
		});

		it('keeps an emptied column unit map empty rather than fanning a unit out', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Formatting, controls: { columnUnits: true } },
			];
			const oldSpec = oldSpecWith({ formatting: { columnUnits: {} } }, [
				builderQueryNamed('A'),
			]);

			expect(buildPluginSpec(sections, { oldSpec }).formatting).toBeUndefined();
		});

		it('never seeds a panel-wide unit from per-column units (Table → TimeSeries)', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Formatting, controls: { unit: true, decimals: true } },
			];
			const oldSpec = oldSpecWith(
				{ formatting: { columnUnits: { A: 'ms', B: 'ns' }, decimalPrecision: 2 } },
				[builderQueryNamed('A')],
			);

			expect(buildPluginSpec(sections, { oldSpec }).formatting).toStrictEqual({
				decimalPrecision: 2,
			});
		});

		it('carries a decimalPrecision of 0 (falsy but defined) and omits missing fields', () => {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Formatting, controls: { unit: true, decimals: true } },
			];
			const oldSpec = oldSpecWith({ formatting: { decimalPrecision: 0 } });

			expect(buildPluginSpec(sections, { oldSpec }).formatting).toStrictEqual({
				decimalPrecision: 0,
			});
		});

		it('seeds no formatting on a new panel or when nothing supported is present', () => {
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Formatting,
					controls: { decimals: true, columnUnits: true },
				},
			];
			expect(buildPluginSpec(sections)).toStrictEqual({});
			expect(
				buildPluginSpec(sections, {
					oldSpec: oldSpecWith({ formatting: { unit: 'ms' } }),
				}),
			).toStrictEqual({});
		});
	});

	describe('columns seed', () => {
		it('seeds the signal default columns when a Columns section is present', () => {
			const columns = [{ name: 'timestamp' }, { name: 'body' }];
			mockDefaultColumnsForSignal.mockReturnValue(columns);

			const result = buildPluginSpec([{ kind: SectionKind.Columns }], {
				signal: TelemetrytypesSignalDTO.traces,
			});

			expect(mockDefaultColumnsForSignal).toHaveBeenCalledWith(
				TelemetrytypesSignalDTO.traces,
			);
			expect(result.selectFields).toBe(columns);
		});

		it('seeds nothing (and skips the lookup) when no signal is in context', () => {
			const result = buildPluginSpec([{ kind: SectionKind.Columns }]);

			expect(mockDefaultColumnsForSignal).not.toHaveBeenCalled();
			expect(result).toStrictEqual({});
		});
	});

	describe('thresholds seed (variant remap)', () => {
		function switchThresholds(
			variant: ThresholdVariant | undefined,
			thresholds: unknown[],
			queries: unknown[] = [],
			axis?: ThresholdAxisPicker,
		): unknown {
			const sections: SectionConfig[] = [
				{ kind: SectionKind.Thresholds, controls: { variant, axis } },
			];
			return buildPluginSpec(sections, {
				oldSpec: oldSpecWith({ thresholds }, queries),
			}).thresholds;
		}

		it('keeps color/value/unit/label within the label variant (and defaults to label)', () => {
			expect(
				switchThresholds(undefined, [
					{ value: 80, color: '#F1575F', unit: 'ms', label: 'warn' },
				]),
			).toStrictEqual([
				{ value: 80, color: '#F1575F', unit: 'ms', label: 'warn' },
			]);
		});

		it('remaps label → comparison, seeding operator + format and dropping label', () => {
			expect(
				switchThresholds(ThresholdVariant.COMPARISON, [
					{ value: 80, color: '#F1575F', label: 'warn' },
				]),
			).toStrictEqual([
				{
					value: 80,
					color: '#F1575F',
					operator: DashboardtypesComparisonOperatorDTO.above,
					format: DashboardtypesThresholdFormatDTO.text,
				},
			]);
		});

		it('preserves operator/format and keys onto the first query column when remapping comparison → table', () => {
			expect(
				switchThresholds(
					ThresholdVariant.TABLE,
					[
						{
							value: 80,
							color: '#F1575F',
							operator: DashboardtypesComparisonOperatorDTO.below,
							format: DashboardtypesThresholdFormatDTO.text,
						},
					],
					[builderQueryNamed('A')],
				),
			).toStrictEqual([
				{
					value: 80,
					color: '#F1575F',
					operator: DashboardtypesComparisonOperatorDTO.below,
					format: DashboardtypesThresholdFormatDTO.text,
					columnName: 'A',
				},
			]);
		});

		it('keeps an existing columnName instead of the derived default', () => {
			expect(
				switchThresholds(
					ThresholdVariant.TABLE,
					[{ value: 80, color: '#F1575F', columnName: 'p99' }],
					[builderQueryNamed('A')],
				),
			).toStrictEqual([
				{
					value: 80,
					color: '#F1575F',
					operator: DashboardtypesComparisonOperatorDTO.above,
					format: DashboardtypesThresholdFormatDTO.background,
					columnName: 'p99',
				},
			]);
		});

		it('drops table thresholds when no column can be derived (empty columnName fails the save)', () => {
			expect(
				switchThresholds(ThresholdVariant.TABLE, [{ value: 80, color: '#F1575F' }]),
			).toBeUndefined();
		});

		it('drops table-only operator/format/columnName when remapping table → label', () => {
			expect(
				switchThresholds(ThresholdVariant.LABEL, [
					{
						value: 0,
						color: '#F1575F',
						operator: DashboardtypesComparisonOperatorDTO.above,
						format: DashboardtypesThresholdFormatDTO.background,
						columnName: 'p99',
					},
				]),
			).toStrictEqual([{ value: 0, color: '#F1575F' }]);
		});

		it('drops x thresholds and the axis field for a kind without an axis picker', () => {
			expect(
				switchThresholds(ThresholdVariant.LABEL, [
					{ value: 5, color: '#F1575F', axis: DashboardtypesThresholdAxisDTO.x },
					{ value: 80, color: '#F1575F', axis: DashboardtypesThresholdAxisDTO.y },
				]),
			).toStrictEqual([{ value: 80, color: '#F1575F' }]);
			expect(
				switchThresholds(ThresholdVariant.COMPARISON, [
					{ value: 5, color: '#F1575F', axis: DashboardtypesThresholdAxisDTO.x },
				]),
			).toBeUndefined();
		});

		it('keeps the axis for a kind with an axis picker, defaulting to y', () => {
			expect(
				switchThresholds(
					ThresholdVariant.LABEL,
					[
						{ value: 5, color: '#F1575F', axis: DashboardtypesThresholdAxisDTO.x },
						{ value: 80, color: '#F1575F' },
					],
					[],
					ThresholdAxisPicker.SCATTER,
				),
			).toStrictEqual([
				{ value: 5, color: '#F1575F', axis: DashboardtypesThresholdAxisDTO.x },
				{ value: 80, color: '#F1575F', axis: DashboardtypesThresholdAxisDTO.y },
			]);
		});

		it('carries a secondary axis id only to a kind that keeps the axis', () => {
			const oldSpec = oldSpecWith({
				axes: { secondary: [{ id: 'x' }] },
				thresholds: [
					{ value: 5, color: '#F1575F', axisId: 'x' },
					{ value: 80, color: '#F1575F', axisId: 'gone' },
				],
			});
			const seedFor = (axis: ThresholdAxisPicker): unknown =>
				buildPluginSpec([{ kind: SectionKind.Thresholds, controls: { axis } }], {
					oldSpec,
				}).thresholds;

			expect(seedFor(ThresholdAxisPicker.SECONDARY)).toStrictEqual([
				{ value: 5, color: '#F1575F', axisId: 'x' },
				{ value: 80, color: '#F1575F', axisId: '' },
			]);
			expect(seedFor(ThresholdAxisPicker.SCATTER)).toStrictEqual([
				{ value: 5, color: '#F1575F', axis: DashboardtypesThresholdAxisDTO.y },
				{ value: 80, color: '#F1575F', axis: DashboardtypesThresholdAxisDTO.y },
			]);
		});

		it.each([
			{ primaryUnit: 's', expected: [{ value: 500, unit: 'ms' }] },
			{ primaryUnit: 'reqps', expected: undefined },
		])(
			'keeps the unit of an ms axis on a kind without secondary axes, or drops it on $primaryUnit',
			({ primaryUnit, expected }) => {
				const { thresholds } = buildPluginSpec(
					[
						{
							kind: SectionKind.Thresholds,
							controls: { variant: ThresholdVariant.COMPARISON },
						},
					],
					{
						oldSpec: oldSpecWith({
							formatting: { unit: primaryUnit },
							axes: { secondary: [{ id: 'lat', unit: 'ms' }] },
							thresholds: [{ value: 500, color: '#F1575F', axisId: 'lat' }],
						}),
					},
				);

				expect(
					thresholds?.map(({ value, unit }) => ({ value, unit })),
				).toStrictEqual(expected);
			},
		);

		it('seeds nothing for an empty or absent threshold list', () => {
			expect(switchThresholds(ThresholdVariant.LABEL, [])).toBeUndefined();
			const sections: SectionConfig[] = [
				{
					kind: SectionKind.Thresholds,
					controls: { variant: ThresholdVariant.LABEL },
				},
			];
			expect(buildPluginSpec(sections)).toStrictEqual({});
		});
	});

	// Integration against real kind configs — guards against a section-config regression.
	describe('per-kind defaults (real sections, no context)', () => {
		it('seeds the full TimeSeries default set', () => {
			expect(buildPluginSpec(timeSeriesSections)).toStrictEqual({
				visualization: {
					timePreference: DashboardtypesTimePreferenceDTO.global_time,
				},
				legend: { position: DashboardtypesLegendPositionDTO.bottom },
				chartAppearance: {
					lineStyle: DashboardtypesLineStyleDTO.solid,
					lineInterpolation: DashboardtypesLineInterpolationDTO.spline,
					fillMode: DashboardtypesFillModeDTO.none,
				},
			});
		});

		it('seeds the full Area default set, filled solid and stacked', () => {
			expect(buildPluginSpec(areaSections)).toStrictEqual({
				visualization: {
					timePreference: DashboardtypesTimePreferenceDTO.global_time,
					stack: DashboardtypesStackModeDTO.normal,
				},
				legend: { position: DashboardtypesLegendPositionDTO.bottom },
				chartAppearance: {
					lineStyle: DashboardtypesLineStyleDTO.solid,
					lineInterpolation: DashboardtypesLineInterpolationDTO.spline,
					fillMode: DashboardtypesFillModeDTO.solid,
				},
			});
		});

		it('returns an empty spec for List (only switchPanelKind, nothing to seed)', () => {
			expect(buildPluginSpec(listSections)).toStrictEqual({});
		});
	});

	describe('geo map', () => {
		it('seeds the ramp only, so every other field reads as derived', () => {
			expect(buildPluginSpec(geoMapSections)).toStrictEqual({
				visualization: { timePreference: 'global_time' },
				chartAppearance: {
					colors: { mode: 'palette', palette: 'lava', scale: 'log' },
				},
				legend: { position: 'bottom' },
			});
		});

		it('keeps the ramp across a heatmap switch but not the fields the other kind lacks', () => {
			const fromHeatmap = oldSpecWith({
				chartAppearance: {
					colors: {
						mode: 'opacity',
						palette: 'ice',
						scale: 'sqrt',
						steps: 16,
						minCount: 1,
						fill: '#fff',
					},
				},
			});
			expect(
				buildPluginSpec(geoMapSections, { oldSpec: fromHeatmap }).chartAppearance,
			).toStrictEqual({
				colors: {
					mode: 'opacity',
					fill: '#fff',
					palette: 'ice',
					scale: 'sqrt',
					steps: 16,
				},
			});

			const fromGeoMap = oldSpecWith({
				chartAppearance: {
					colors: { palette: 'ice', scale: 'linear', min: 0, max: 10 },
					bubbles: { minRadius: 2 },
					labels: false,
				},
			});
			expect(
				buildPluginSpec(heatmapSections, { oldSpec: fromGeoMap }).chartAppearance,
			).toStrictEqual({
				colors: { palette: 'ice', scale: 'linear', mode: 'palette' },
			});
		});

		it('carries comparison thresholds without their format', () => {
			const fromNumber = oldSpecWith({
				thresholds: [
					{ value: 5, color: 'Red', operator: 'below', format: 'background' },
				],
			});

			expect(
				buildPluginSpec(geoMapSections, { oldSpec: fromNumber }).thresholds,
			).toStrictEqual([{ value: 5, color: 'Red', operator: 'below' }]);
		});

		it('shares column units with Table', () => {
			const fromTable = oldSpecWith({
				formatting: { columnUnits: { A: 'percent' }, decimalPrecision: '2' },
			});

			expect(
				buildPluginSpec(geoMapSections, { oldSpec: fromTable }).formatting,
			).toStrictEqual({ columnUnits: { A: 'percent' }, decimalPrecision: '2' });
		});
	});
});
