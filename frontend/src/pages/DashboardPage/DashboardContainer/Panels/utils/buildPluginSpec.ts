import {
	DashboardtypesComparisonOperatorDTO,
	DashboardtypesFillModeDTO,
	DashboardtypesHeatmapColorModeDTO,
	DashboardtypesHeatmapColorScaleDTO,
	DashboardtypesHeatmapPaletteDTO,
	DashboardtypesHeatmapYScaleDTO,
	DashboardtypesLegendPositionDTO,
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
	type DashboardtypesPanelSpecDTO,
	DashboardtypesStackModeDTO,
	DashboardtypesThresholdAxisDTO,
	DashboardtypesThresholdFormatDTO,
	DashboardtypesTextAlignDTO,
	DashboardtypesTimePreferenceDTO,
	DashboardtypesVerticalAlignDTO,
	type TelemetrytypesSignalDTO,
} from 'api/generated/services/sigNoz.schemas';
import { isEmpty, mapValues } from 'lodash-es';

import { defaultColumnsForSignal } from '../../PanelEditor/ListColumnsEditor/selectFields';
import {
	type AnyThreshold,
	type ControlledSectionKind,
	type PanelFormattingSlice,
	type QueryAppearanceSlice,
	type SectionConfig,
	type SectionControls,
	SectionKind,
	type SectionSpecMap,
	ThresholdAxisPicker,
	ThresholdVariant,
} from '../types/sections';
import { DEFAULT_BAR_COLOR } from '../../PanelEditor/ConfigPane/sections/AppearanceSection/barColorOptions';
import { PRIMARY_AXIS_ID } from './axes/constants';
import { reassignDanglingThresholds } from './axes/reconcileAxes';
import { getTableColumnKeys } from './getTableColumnKeys';

/** Matches what the server writes for unset `chartAppearance.percentiles.values`. */
const DEFAULT_DISTRIBUTION_PERCENTILES = [50, 90, 99];

/** Cross-section of the per-kind spec union; assigned to `plugin.spec` (unknown) at the boundary. */
export interface SeededPluginSpec {
	visualization?: SectionSpecMap[SectionKind.Visualization];
	axes?: SectionSpecMap[SectionKind.Axes];
	legend?: SectionSpecMap[SectionKind.Legend];
	chartAppearance?: SectionSpecMap[SectionKind.ChartAppearance];
	appearance?: SectionSpecMap[SectionKind.Appearance];
	formatting?: Pick<
		PanelFormattingSlice,
		'unit' | 'decimalPrecision' | 'columnUnits'
	>;
	selectFields?: SectionSpecMap[SectionKind.Columns];
	thresholds?: AnyThreshold[];
	presentation?: SectionSpecMap[SectionKind.TextLayout];
	headerOptions?: SectionSpecMap[SectionKind.PanelHeader];
	/** Text panel body. Not a config section — the editor's main pane owns it. */
	text?: string;
}

export interface SeedContext {
	/** Present only on a kind switch — the spec being switched away from, to carry config across. */
	oldSpec?: DashboardtypesPanelSpecDTO;
	signal?: TelemetrytypesSignalDTO;
}

/** `SeedContext` plus `oldSpec.plugin.spec` (typed `unknown`) resolved once, so seeds read it without re-casting. */
interface ResolvedSeedContext extends SeedContext {
	oldPluginSpec?: SeededPluginSpec;
}

interface AnyThresholdFields {
	color: string;
	value: number;
	unit?: string;
	operator?: DashboardtypesComparisonOperatorDTO;
	format?: DashboardtypesThresholdFormatDTO;
	columnName?: string;
	label?: string;
	/** Scatter's x or y. */
	axis?: DashboardtypesThresholdAxisDTO;
	/** A secondary axis id, on the time charts. */
	axisId?: string;
}

/** Remaps a threshold to the target variant, seeding the fields that variant needs to stay functional. */
function toThresholdVariant(
	source: AnyThresholdFields,
	variant: ThresholdVariant,
	axisPicker: ThresholdAxisPicker | undefined,
	defaultColumnName?: string,
): AnyThreshold {
	const core = {
		color: source.color,
		value: source.value,
		...(source.unit !== undefined && { unit: source.unit }),
	};
	if (variant === ThresholdVariant.COMPARISON) {
		return {
			...core,
			operator: source.operator ?? DashboardtypesComparisonOperatorDTO.above,
			format: source.format ?? DashboardtypesThresholdFormatDTO.text,
		};
	}
	if (variant === ThresholdVariant.COLOR) {
		return {
			...core,
			operator: source.operator ?? DashboardtypesComparisonOperatorDTO.above,
		};
	}
	if (variant === ThresholdVariant.TABLE) {
		return {
			...core,
			operator: source.operator ?? DashboardtypesComparisonOperatorDTO.above,
			format: source.format ?? DashboardtypesThresholdFormatDTO.background,
			columnName: source.columnName || defaultColumnName || '',
		};
	}
	const label = source.label !== undefined && { label: source.label };
	if (axisPicker === ThresholdAxisPicker.SCATTER) {
		return {
			...core,
			...label,
			axis:
				source.axis === DashboardtypesThresholdAxisDTO.x
					? DashboardtypesThresholdAxisDTO.x
					: DashboardtypesThresholdAxisDTO.y,
		};
	}
	return {
		...core,
		...label,
		...(axisPicker === ThresholdAxisPicker.SECONDARY && {
			axisId: source.axisId ?? PRIMARY_AXIS_ID,
		}),
	};
}

/**
 * How each section derives its plugin-spec slice on create/switch — the single place a section
 * declares this. Sections absent from `SECTION_SEEDS` seed nothing. Mapped over `SectionKind` so
 * every `seed` receives its own kind's `controls` (atomic kinds get `undefined`), no per-seed cast.
 * A `seed` returns an empty object/array (never `undefined`) when it has nothing to carry;
 * `buildPluginSpec` drops the empties so the omit decision lives in one place.
 */
type SectionSeeds = {
	[K in SectionKind]?: {
		specKey: keyof SeededPluginSpec;
		seed: (
			controls: K extends ControlledSectionKind ? SectionControls[K] : undefined,
			ctx: ResolvedSeedContext,
		) => object;
	};
};

function isEmptySlice(value: object): boolean {
	return Array.isArray(value)
		? value.length === 0
		: Object.keys(value).length === 0;
}

/**
 * Translates stacking across a Bar↔Area switch rather than dropping it. Area's
 * `percent` has no bar equivalent, so it collapses to stacked-on; a stack-mode kind
 * with nothing to carry starts on `normal`.
 */
function translateStackingForKind(
	controls: SectionControls[SectionKind.Visualization],
	old: SectionSpecMap[SectionKind.Visualization] | undefined,
): Pick<
	SectionSpecMap[SectionKind.Visualization],
	'stack' | 'stackedBarChart'
> {
	if (controls.stacking) {
		if (old?.stackedBarChart !== undefined) {
			return { stackedBarChart: old.stackedBarChart };
		}
		if (old?.stack !== undefined) {
			return { stackedBarChart: old.stack !== DashboardtypesStackModeDTO.none };
		}
		return {};
	}
	if (controls.stackMode || controls.bucketStack) {
		if (old?.stack !== undefined) {
			return { stack: old.stack };
		}
		if (old?.stackedBarChart !== undefined) {
			return {
				stack: old.stackedBarChart
					? DashboardtypesStackModeDTO.normal
					: DashboardtypesStackModeDTO.none,
			};
		}
		return { stack: DashboardtypesStackModeDTO.normal };
	}
	return {};
}

type ChartAppearanceSlice = SectionSpecMap[SectionKind.ChartAppearance];
type ChartColors = NonNullable<ChartAppearanceSlice['colors']>;

/**
 * Heatmap and Geo Map share the ramp but not the range or fill fields, and the
 * save API rejects a field the target kind lacks.
 */
function seedColors(
	controls: SectionControls[SectionKind.ChartAppearance],
	colors: ChartColors | undefined,
): ChartColors | undefined {
	const ramp = {
		mode: colors?.mode ?? DashboardtypesHeatmapColorModeDTO.palette,
		palette: colors?.palette ?? DashboardtypesHeatmapPaletteDTO.lava,
		scale: colors?.scale ?? DashboardtypesHeatmapColorScaleDTO.log,
		...(colors?.steps && { steps: colors.steps }),
		...(colors?.fill !== undefined && { fill: colors.fill }),
	};
	if (controls.colors) {
		return {
			...ramp,
			...(colors?.minCount != null && { minCount: colors.minCount }),
			...(colors?.maxCount != null && { maxCount: colors.maxCount }),
		};
	}
	if (controls.mapColors) {
		return {
			...ramp,
			...(colors?.min != null && { min: colors.min }),
			...(colors?.max != null && { max: colors.max }),
		};
	}
	return undefined;
}

/** Geo Map's circle range and names; carried only between kinds that declare them. */
function seedMapMarks(
	controls: SectionControls[SectionKind.ChartAppearance],
	{ bubbles, labels }: Pick<ChartAppearanceSlice, 'bubbles' | 'labels'>,
): Pick<ChartAppearanceSlice, 'bubbles' | 'labels'> {
	return {
		...(controls.bubbles && bubbles && { bubbles }),
		...(controls.labels && labels != null && { labels }),
	};
}

/** The set line fields the kind declares, in values it accepts. */
function carryLineFields(
	controls: SectionControls[SectionKind.ChartAppearance],
	old: QueryAppearanceSlice,
): QueryAppearanceSlice {
	// An always-filled kind's wire enum has no `none`, so the save API would
	// reject it. Keyed off the capability, not the kind.
	const fillMode =
		controls.fillOpacity && old.fillMode === DashboardtypesFillModeDTO.none
			? DashboardtypesFillModeDTO.solid
			: old.fillMode;
	return {
		...(controls.lineStyle && old.lineStyle && { lineStyle: old.lineStyle }),
		...(controls.lineInterpolation &&
			old.lineInterpolation && { lineInterpolation: old.lineInterpolation }),
		...(controls.fillMode && fillMode && { fillMode }),
		...(controls.fillOpacity &&
			old.fillOpacity != null && { fillOpacity: old.fillOpacity }),
		...(controls.showPoints &&
			old.showPoints != null && { showPoints: old.showPoints }),
		...(controls.spanGaps && old.spanGaps && { spanGaps: old.spanGaps }),
	};
}

const SECTION_SEEDS: SectionSeeds = {
	[SectionKind.Appearance]: {
		specKey: 'appearance',
		// Carries the toggles the target kind declares; unset reads as off.
		seed: (
			controls,
			{ oldPluginSpec },
		): SectionSpecMap[SectionKind.Appearance] => {
			const old = oldPluginSpec?.appearance;
			return {
				barColor: (controls.barColor && old?.barColor) || DEFAULT_BAR_COLOR,
				...(controls.showRank &&
					old?.showRank !== undefined && { showRank: old.showRank }),
				...(controls.showShare &&
					old?.showShare !== undefined && { showShare: old.showShare }),
			};
		},
	},
	[SectionKind.TextLayout]: {
		specKey: 'presentation',
		// Explicit alignment defaults (not the API's implicit ones) so the controls
		// open on a value, and the body carries across a kind switch and back.
		// `background` has no default — an unset field is the standard card.
		seed: (
			_controls,
			{ oldPluginSpec },
		): SectionSpecMap[SectionKind.TextLayout] => {
			const old = oldPluginSpec?.presentation;
			return {
				textAlign: old?.textAlign ?? DashboardtypesTextAlignDTO.left,
				verticalAlign: old?.verticalAlign ?? DashboardtypesVerticalAlignDTO.top,
				...(old?.background && { background: old.background }),
			};
		},
	},
	[SectionKind.PanelHeader]: {
		specKey: 'headerOptions',
		// Only an active opt-out carries; absent = show (the API's zero value).
		seed: (
			_controls,
			{ oldPluginSpec },
		): SectionSpecMap[SectionKind.PanelHeader] =>
			oldPluginSpec?.headerOptions?.hide ? { hide: true } : {},
	},
	[SectionKind.Visualization]: {
		specKey: 'visualization',
		seed: (
			controls,
			{ oldPluginSpec },
		): SectionSpecMap[SectionKind.Visualization] => {
			const old = oldPluginSpec?.visualization;
			return {
				...(controls.timePreference && {
					timePreference:
						old?.timePreference ?? DashboardtypesTimePreferenceDTO.global_time,
				}),
				...translateStackingForKind(controls, old),
				...(controls.fillSpans &&
					old?.fillSpans !== undefined && { fillSpans: old.fillSpans }),
			};
		},
	},
	[SectionKind.Axes]: {
		specKey: 'axes',
		seed: (controls, { oldPluginSpec }): SectionSpecMap[SectionKind.Axes] => {
			const old = oldPluginSpec?.axes ?? {};
			return {
				...(controls.minMax &&
					typeof old.softMin === 'number' && { softMin: old.softMin }),
				...(controls.minMax &&
					typeof old.softMax === 'number' && { softMax: old.softMax }),
				...(controls.logScale &&
					old.isLogScale !== undefined && { isLogScale: old.isLogScale }),
				...(controls.side && old.side && { side: old.side }),
				...(controls.side && old.label && { label: old.label }),
				// A percent stack the kind rejects becomes a normal one.
				...(controls.secondary &&
					old.secondary?.length && {
						secondary: controls.secondaryStackModes?.includes(
							DashboardtypesStackModeDTO.percent,
						)
							? old.secondary
							: old.secondary.map((axis) =>
									axis.stack === DashboardtypesStackModeDTO.percent
										? { ...axis, stack: DashboardtypesStackModeDTO.normal }
										: axis,
								),
					}),
				// Seeded so the control opens on the axis being drawn.
				...(controls.y && {
					y: { scale: old.y?.scale ?? DashboardtypesHeatmapYScaleDTO.auto },
				}),
			};
		},
	},
	[SectionKind.Legend]: {
		specKey: 'legend',
		seed: (controls, { oldPluginSpec }): SectionSpecMap[SectionKind.Legend] => {
			const old = oldPluginSpec?.legend;
			// customColors is keyed by series label, which the new kind may not reproduce.
			return controls.position
				? { position: old?.position ?? DashboardtypesLegendPositionDTO.bottom }
				: {};
		},
	},
	[SectionKind.ChartAppearance]: {
		specKey: 'chartAppearance',
		seed: (
			controls,
			{ oldPluginSpec },
		): SectionSpecMap[SectionKind.ChartAppearance] => {
			// One guard on the optional old slice, then read fields with carried-or-default values.
			const { queries, colors, bubbles, labels, percentiles, ...lineFields } =
				oldPluginSpec?.chartAppearance ?? {};
			const { showPoints, ...carried } = carryLineFields(controls, {
				lineStyle: DashboardtypesLineStyleDTO.solid,
				lineInterpolation: DashboardtypesLineInterpolationDTO.spline,
				fillMode: DashboardtypesFillModeDTO.none,
				...lineFields,
			});
			const appearance: SectionSpecMap[SectionKind.ChartAppearance] = {
				...carried,
				...(showPoints != null && { showPoints }),
			};
			if (controls.queries && !isEmpty(queries)) {
				appearance.queries = mapValues(queries, (override) =>
					carryLineFields(controls, override),
				);
			}
			// The server's default for unset percentiles, so a new panel previews the same.
			if (controls.percentiles) {
				appearance.percentiles = percentiles ?? {
					enabled: true,
					values: DEFAULT_DISTRIBUTION_PERCENTILES,
				};
			}
			// Seeded so the controls open on the ramp the grid is drawn with; the
			// count bounds and step count stay unset, which reads as derived.
			const seededColors = seedColors(controls, colors);
			if (seededColors) {
				appearance.colors = seededColors;
			}
			return { ...appearance, ...seedMapMarks(controls, { bubbles, labels }) };
		},
	},
	[SectionKind.Formatting]: {
		specKey: 'formatting',
		seed: (
			controls,
			{ oldSpec, oldPluginSpec },
		): NonNullable<SeededPluginSpec['formatting']> => {
			const old = oldPluginSpec?.formatting;
			// Carry a field only when the target kind declares it (e.g. Table has no `unit`),
			// else the save API rejects the spec.
			const carried: NonNullable<SeededPluginSpec['formatting']> = {
				...(controls.unit && old?.unit !== undefined && { unit: old.unit }),
				...(controls.decimals &&
					old?.decimalPrecision !== undefined && {
						decimalPrecision: old.decimalPrecision,
					}),
			};
			// Kinds that both key units per column (Table ↔ Scatter Plot) share the keys.
			if (controls.columnUnits && old?.columnUnits) {
				if (Object.keys(old.columnUnits).length > 0) {
					carried.columnUnits = { ...old.columnUnits };
				}
				return carried;
			}
			// A panel-wide unit fans out to every value column when the target keys units
			// per column (→ Table). One-way: `columnUnits` never seed a panel-wide `unit`.
			const unit = old?.unit;
			if (controls.columnUnits && unit) {
				const keys = getTableColumnKeys(oldSpec?.queries ?? []);
				if (keys.length > 0) {
					carried.columnUnits = Object.fromEntries(keys.map((key) => [key, unit]));
				}
			}
			return carried;
		},
	},
	[SectionKind.Columns]: {
		specKey: 'selectFields',
		seed: (_controls, { signal }): SectionSpecMap[SectionKind.Columns] =>
			signal ? defaultColumnsForSignal(signal) : [],
	},
	[SectionKind.Thresholds]: {
		specKey: 'thresholds',
		seed: (controls, { oldSpec, oldPluginSpec }): AnyThreshold[] => {
			const variant = controls.variant ?? ThresholdVariant.LABEL;
			const old = oldPluginSpec?.thresholds;
			if (!oldSpec || !old || old.length === 0) {
				return [];
			}
			// The save API rejects an empty table-threshold columnName.
			const defaultColumnName =
				variant === ThresholdVariant.TABLE
					? getTableColumnKeys(oldSpec.queries ?? [])[0]
					: undefined;
			const axisPicker = controls.axis;
			// A kind without secondary axes loses them all, as if each had been removed.
			const carried = reassignDanglingThresholds(
				oldSpec,
				old,
				axisPicker === ThresholdAxisPicker.SECONDARY
					? oldPluginSpec?.axes
					: undefined,
			);
			// Only Scatter can place an x threshold.
			const mapped = (carried as AnyThresholdFields[])
				.filter(
					(threshold) =>
						axisPicker === ThresholdAxisPicker.SCATTER ||
						threshold.axis !== DashboardtypesThresholdAxisDTO.x,
				)
				.map((threshold) =>
					toThresholdVariant(threshold, variant, axisPicker, defaultColumnName),
				);
			return variant === ThresholdVariant.TABLE
				? mapped.filter((t) => (t as { columnName?: string }).columnName)
				: mapped;
		},
	},
};

/**
 * Builds a kind's plugin spec from its declared `sections`: no context → per-kind defaults
 * (new panel); `{ oldSpec, signal }` → defaults plus the config each target section carries.
 */
export function buildPluginSpec(
	sections: SectionConfig[],
	ctx: SeedContext = {},
): SeededPluginSpec {
	const spec: SeededPluginSpec = {};

	// One localized cast for all seeds: `plugin.spec` is typed `unknown`.
	const resolved: ResolvedSeedContext = {
		...ctx,
		oldPluginSpec: ctx.oldSpec?.plugin.spec as SeededPluginSpec | undefined,
	};

	sections.forEach((section) => {
		const entry = SECTION_SEEDS[section.kind];
		if (!entry) {
			return;
		}
		const controls = 'controls' in section ? section.controls : undefined;
		// The lookup can't prove `section.controls` matches `entry`'s key, so `entry.seed`
		// is a union of differently-typed fns; one boundary cast, in place of a per-seed one.
		const seed = entry.seed as (c: unknown, ctx: ResolvedSeedContext) => object;
		const value = seed(controls, resolved);
		if (!isEmptySlice(value)) {
			// specKey ↔ value correlation can't be proven across the lookup; one localized cast.
			(spec as Record<string, unknown>)[entry.specKey] = value;
		}
	});

	return spec;
}
