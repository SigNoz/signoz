import type { ComponentType } from 'react';
import {
	type DashboardtypesAxisThresholdDTO,
	type DashboardtypesDistributionAxesDTO,
	type DashboardtypesGeoMapChartAppearanceDTO,
	DashboardtypesGeoMapLayerDTO,
	type DashboardtypesGeoMapLocationDTO,
	DashboardtypesGeoMapSettingsDTO,
	DashboardtypesLinkDTO,
	DashboardtypesHistogramBucketsDTO,
	DashboardtypesLegendDTO,
	DashboardtypesPanelSpecDTO,
	DashboardtypesScatterPlotAxesDTO,
	DashboardtypesScatterPlotDimensionsDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	SectionKind,
	type AnyThreshold,
	type GeoMapPlacementSlice,
	type PanelAxesSlice,
	type PanelChartAppearanceSlice,
	type PanelFormattingSlice,
	type PanelVisualizationSlice,
	type SectionEditorProps,
	type SectionSpecMap,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { fitBubbleRadius } from 'pages/DashboardPage/DashboardContainer/Panels/kinds/GeoMapPanel/utils/chartOptions';
import { dropDanglingThresholdAxes } from 'pages/DashboardPage/DashboardContainer/Panels/utils/axes/reconcileAxes';
import type { SeededPluginSpec } from 'pages/DashboardPage/DashboardContainer/Panels/utils/buildPluginSpec';

import type { SectionEditorContext } from './sectionContext';
import AppearanceSection from './sections/AppearanceSection/AppearanceSection';
import AxesSection from './sections/AxesSection/AxesSection';
import BucketsSection from './sections/BucketsSection/BucketsSection';
import ChartAppearanceSection from './sections/ChartAppearanceSection/ChartAppearanceSection';
import ContextLinksSection from './sections/ContextLinksSection/ContextLinksSection';
import DimensionsSection from './sections/DimensionsSection/DimensionsSection';
import DistributionAxesSection from './sections/DistributionAxesSection/DistributionAxesSection';
import FormattingSection from './sections/FormattingSection/FormattingSection';
import LegendSection from './sections/LegendSection/LegendSection';
import LocationSection from './sections/LocationSection/LocationSection';
import PanelHeaderSection from './sections/PanelHeaderSection/PanelHeaderSection';
import ScatterAxesSection from './sections/ScatterAxesSection/ScatterAxesSection';
import TextLayoutSection from './sections/TextLayoutSection/TextLayoutSection';
import ThresholdsSection from './sections/ThresholdsSection/ThresholdsSection';
import VisualizationSection from './sections/VisualizationSection/VisualizationSection';

type PanelSpec = DashboardtypesPanelSpecDTO;

/**
 * Pairs a section kind with its editor component and a typed lens into the panel spec.
 * The lens reads/writes over the WHOLE panel spec, so a section can target either the
 * plugin spec (`spec.plugin.spec.<key>`) or a panel-level field (e.g. `spec.links`).
 */
export interface SectionDescriptor<K extends SectionKind> {
	Component: ComponentType<SectionEditorProps<K>>;
	get: (spec: PanelSpec) => SectionSpecMap[K] | undefined;
	update: (spec: PanelSpec, value: SectionSpecMap[K]) => PanelSpec;
}

// The plugin spec is a discriminated union over panel kinds; reading/writing a shared
// slice (formatting, axes, …) by key is the one place the union must be narrowed. The
// helper concentrates that cast so the registry entries stay declarative.
type PluginSpecSlice = Partial<Record<string, unknown>>;

function getPluginSlice<T>(spec: PanelSpec, key: string): T | undefined {
	return (spec.plugin.spec as PluginSpecSlice)[key] as T | undefined;
}

function updatePluginSlice(
	spec: PanelSpec,
	key: string,
	value: unknown,
): PanelSpec {
	return {
		...spec,
		plugin: {
			...spec.plugin,
			spec: { ...(spec.plugin.spec as PluginSpecSlice), [key]: value },
		},
	} as PanelSpec;
}

/**
 * Registry of section editors. Partial by design: only sections with a built editor
 * appear here, so ConfigPane renders exactly those and silently skips the rest. Adding
 * a section editor = one entry here + one component file.
 */
export const SECTION_REGISTRY: {
	[K in SectionKind]?: SectionDescriptor<K>;
} = {
	[SectionKind.Formatting]: {
		Component: FormattingSection,
		get: (spec): PanelFormattingSlice | undefined =>
			getPluginSlice<PanelFormattingSlice>(spec, 'formatting'),
		update: (spec, formatting): PanelSpec =>
			updatePluginSlice(spec, 'formatting', formatting),
	},
	// Removing a secondary axis moves its thresholds to the primary axis.
	[SectionKind.Axes]: {
		Component: AxesSection,
		get: (spec): PanelAxesSlice | undefined =>
			getPluginSlice<PanelAxesSlice>(spec, 'axes'),
		update: (spec, axes): PanelSpec => {
			const thresholds = getPluginSlice<AnyThreshold[]>(spec, 'thresholds');
			const next = updatePluginSlice(spec, 'axes', axes);
			return thresholds?.length
				? updatePluginSlice(
						next,
						'thresholds',
						dropDanglingThresholdAxes(
							thresholds as DashboardtypesAxisThresholdDTO[],
							axes,
						),
					)
				: next;
		},
	},
	// Same `axes` key as above, in Scatter Plot's per-axis shape.
	[SectionKind.ScatterAxes]: {
		Component: ScatterAxesSection,
		get: (spec): DashboardtypesScatterPlotAxesDTO | undefined =>
			getPluginSlice<DashboardtypesScatterPlotAxesDTO>(spec, 'axes'),
		update: (spec, axes): PanelSpec => updatePluginSlice(spec, 'axes', axes),
	},
	// Same `axes` key again, in Distribution's bucket-range/count-scale shape.
	[SectionKind.DistributionAxes]: {
		Component: DistributionAxesSection,
		get: (spec): DashboardtypesDistributionAxesDTO | undefined =>
			getPluginSlice<DashboardtypesDistributionAxesDTO>(spec, 'axes'),
		update: (spec, axes): PanelSpec => updatePluginSlice(spec, 'axes', axes),
	},
	[SectionKind.Dimensions]: {
		Component: DimensionsSection,
		get: (spec): DashboardtypesScatterPlotDimensionsDTO | undefined =>
			getPluginSlice<DashboardtypesScatterPlotDimensionsDTO>(spec, 'dimensions'),
		update: (spec, dimensions): PanelSpec =>
			updatePluginSlice(spec, 'dimensions', dimensions),
	},
	// Two plugin-spec keys: what a row is sets the area and layer it can use.
	[SectionKind.Location]: {
		Component: LocationSection,
		get: (spec): GeoMapPlacementSlice => ({
			location: getPluginSlice<DashboardtypesGeoMapLocationDTO>(spec, 'location'),
			map: getPluginSlice<DashboardtypesGeoMapSettingsDTO>(spec, 'map'),
		}),
		update: (spec, { location, map }): PanelSpec => {
			const next = updatePluginSlice(
				updatePluginSlice(spec, 'location', location),
				'map',
				map,
			);
			const appearance = getPluginSlice<DashboardtypesGeoMapChartAppearanceDTO>(
				spec,
				'chartAppearance',
			);
			const bubbles = fitBubbleRadius(
				appearance?.bubbles,
				map?.layer ?? DashboardtypesGeoMapLayerDTO.regions,
			);
			return bubbles === appearance?.bubbles
				? next
				: updatePluginSlice(next, 'chartAppearance', { ...appearance, bubbles });
		},
	},
	[SectionKind.Legend]: {
		Component: LegendSection,
		get: (spec): DashboardtypesLegendDTO | undefined =>
			getPluginSlice<DashboardtypesLegendDTO>(spec, 'legend'),
		update: (spec, legend): PanelSpec =>
			updatePluginSlice(spec, 'legend', legend),
	},
	[SectionKind.ChartAppearance]: {
		Component: ChartAppearanceSection,
		get: (spec): PanelChartAppearanceSlice | undefined =>
			getPluginSlice<PanelChartAppearanceSlice>(spec, 'chartAppearance'),
		update: (spec, chartAppearance): PanelSpec =>
			updatePluginSlice(spec, 'chartAppearance', chartAppearance),
	},
	[SectionKind.Appearance]: {
		Component: AppearanceSection,
		get: (spec): SectionSpecMap[SectionKind.Appearance] | undefined =>
			getPluginSlice<SectionSpecMap[SectionKind.Appearance]>(spec, 'appearance'),
		update: (spec, appearance): PanelSpec =>
			updatePluginSlice(spec, 'appearance', appearance),
	},
	[SectionKind.Visualization]: {
		Component: VisualizationSection,
		get: (spec): PanelVisualizationSlice | undefined =>
			getPluginSlice<PanelVisualizationSlice>(spec, 'visualization'),
		update: (spec, visualization): PanelSpec =>
			updatePluginSlice(spec, 'visualization', visualization),
	},
	[SectionKind.Buckets]: {
		Component: BucketsSection,
		get: (spec): DashboardtypesHistogramBucketsDTO | undefined =>
			getPluginSlice<DashboardtypesHistogramBucketsDTO>(spec, 'histogramBuckets'),
		update: (spec, buckets): PanelSpec =>
			updatePluginSlice(spec, 'histogramBuckets', buckets),
	},
	[SectionKind.TextLayout]: {
		Component: TextLayoutSection,
		get: (spec): SectionSpecMap[SectionKind.TextLayout] | undefined =>
			getPluginSlice<SectionSpecMap[SectionKind.TextLayout]>(spec, 'presentation'),
		update: (spec, presentation): PanelSpec =>
			updatePluginSlice(spec, 'presentation', presentation),
	},
	[SectionKind.PanelHeader]: {
		Component: PanelHeaderSection,
		get: (spec): SectionSpecMap[SectionKind.PanelHeader] | undefined =>
			getPluginSlice<SectionSpecMap[SectionKind.PanelHeader]>(
				spec,
				'headerOptions',
			),
		update: (spec, headerOptions): PanelSpec =>
			updatePluginSlice(spec, 'headerOptions', headerOptions),
	},
	[SectionKind.ContextLinks]: {
		Component: ContextLinksSection,
		// Panel-level slice (spec.links), not under the plugin spec — no cast needed.
		get: (spec): DashboardtypesLinkDTO[] => spec.links || [],
		update: (spec, links): PanelSpec => ({ ...spec, links }),
	},
	// One editor for every threshold variant (label / comparison / table); the kind's
	// `controls.variant` picks the row editor + element shape. All persist to the same
	// plugin.spec.thresholds key.
	[SectionKind.Thresholds]: {
		Component: ThresholdsSection,
		get: (spec): AnyThreshold[] | undefined =>
			getPluginSlice<AnyThreshold[]>(spec, 'thresholds'),
		// A threshold draft opened before its axis was removed must not bring the id back.
		update: (spec, thresholds): PanelSpec =>
			updatePluginSlice(
				spec,
				'thresholds',
				dropDanglingThresholdAxes(
					thresholds as DashboardtypesAxisThresholdDTO[] | undefined,
					getPluginSlice<PanelAxesSlice>(spec, 'axes'),
				),
			),
	},
};

/**
 * A section descriptor with the kind correlation erased. `SECTION_REGISTRY[kind]` and a
 * `SectionConfig` are both unions keyed by the same `kind`, but TS can't prove the lookup
 * and the config refer to the same member — the classic correlated-union limitation. The
 * resolver below narrows once here (the single localized cast), so render sites compose
 * `get` → `Component` → `update` without any further casts.
 */
export interface ErasedSectionDescriptor {
	Component: ComponentType<
		{
			value: unknown;
			defaultValue?: unknown;
			savedValue?: unknown;
			controls?: unknown;
			onChange: (next: unknown) => void;
		} & SectionEditorContext
	>;
	get: (spec: PanelSpec) => unknown;
	update: (spec: PanelSpec, value: unknown) => PanelSpec;
}

export function resolveSectionEditor(
	kind: SectionKind,
): ErasedSectionDescriptor | undefined {
	return SECTION_REGISTRY[kind] as unknown as
		| ErasedSectionDescriptor
		| undefined;
}

/** A slice's default, read through the same lens from the kind's seeded plugin spec. */
export function getSectionDefault(
	editor: ErasedSectionDescriptor,
	spec: PanelSpec,
	defaults: SeededPluginSpec,
): unknown {
	return editor.get({
		...spec,
		links: [],
		plugin: { ...spec.plugin, spec: defaults },
	} as PanelSpec);
}
