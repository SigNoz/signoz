import type {
	DashboardtypesAreaQueryAppearanceDTO,
	DashboardtypesLinkDTO,
	DashboardtypesAxesDTO,
	DashboardtypesComparisonThresholdDTO,
	DashboardtypesDistributionAxesDTO,
	DashboardtypesDistributionPercentilesDTO,
	DashboardtypesFillModeDTO,
	DashboardtypesFillOpacityDTO,
	DashboardtypesGeoMapBubblesDTO,
	DashboardtypesGeoMapColorsDTO,
	DashboardtypesGeoMapPanelSpecDTO,
	DashboardtypesGeoMapThresholdDTO,
	DashboardtypesHeatmapAxesDTO,
	DashboardtypesHeatmapColorsDTO,
	DashboardtypesHeaderOptionsDTO,
	DashboardtypesHistogramBucketsDTO,
	DashboardtypesLegendDTO,
	DashboardtypesLineInterpolationDTO,
	DashboardtypesLineStyleDTO,
	DashboardtypesPanelFormattingDTO,
	DashboardtypesPanelSpecDTO,
	DashboardtypesScatterPlotAxesDTO,
	DashboardtypesScatterPlotDimensionsDTO,
	DashboardtypesScatterPlotPointsDTO,
	DashboardtypesScatterPlotThresholdDTO,
	DashboardtypesSpanGapsDTO,
	DashboardtypesStackModeDTO,
	DashboardtypesTableFormattingDTO,
	DashboardtypesTableThresholdDTO,
	DashboardtypesTextPresentationDTO,
	DashboardtypesTimeSeriesQueryAppearanceDTO,
	DashboardtypesAxisThresholdDTO,
	DashboardtypesTimePreferenceDTO,
	DashboardtypesTopListAppearanceDTO,
	TelemetrytypesTelemetryFieldKeyDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { LegendSeriesResolver } from '../utils/legendSeries';
import {
	Antenna,
	BarChart,
	Columns3,
	Crosshair,
	Hash,
	Link2,
	MapPin,
	Palette,
	PanelTop,
	PencilRuler,
	Scale3D,
	Signpost,
	Wallpaper,
	AlignLeft,
} from '@signozhq/icons';

// Derived from an actual icon component so the type stays exact (size is a
// constrained IconSize union, not arbitrary strings) and ForwardRef-compatible.
export type SectionIcon = typeof Hash;

export interface SectionMetadata {
	title: string;
	icon: SectionIcon;
	description?: string;
}

/**
 * Discriminant for each config section (the `kind` field of a `SectionConfig`). The
 * string values match the keys each slice persists under in the plugin spec.
 */
export enum SectionKind {
	Formatting = 'formatting',
	Axes = 'axes',
	Legend = 'legend',
	ChartAppearance = 'chartAppearance',
	Buckets = 'buckets',
	Visualization = 'visualization',
	Thresholds = 'thresholds',
	ContextLinks = 'contextLinks',
	Columns = 'columns',
	TextLayout = 'presentation',
	PanelHeader = 'headerOptions',
	Dimensions = 'dimensions',
	/** Scatter Plot's per-axis `axes` shape; `Axes` is the single y-axis shape. */
	ScatterAxes = 'scatterAxes',
	/** Distribution's `axes` shape: the bucket-axis range and count-axis scale. */
	DistributionAxes = 'distributionAxes',
	/** Geo Map's placement: what a row is, its columns, the area, the layer and the value columns. */
	Location = 'location',
	/** Top List's row display, for a kind with no chart to style. */
	Appearance = 'appearance',
}

/**
 * Which threshold editor a kind uses. All three variants persist to the same
 * `plugin.spec.thresholds` key with different element shapes:
 * - `label` — value + color + label lines (TimeSeries / Bar)
 * - `comparison` — value crosses an operator → recolor (Number)
 * - `table` — per-column comparison (Table)
 * - `color` — comparison that always recolors, so it has no format (Geo Map)
 */
export enum ThresholdVariant {
	LABEL = 'label',
	COMPARISON = 'comparison',
	TABLE = 'table',
	COLOR = 'color',
}

/** Which axes a `label` threshold can be placed on. */
export enum ThresholdAxisPicker {
	/** Scatter Plot's x or y. */
	SCATTER = 'scatter',
	/** The primary axis or one of `axes.secondary[]`, by id. */
	SECONDARY = 'secondary',
}

/** Union of every threshold element shape stored under `plugin.spec.thresholds`. */
export type AnyThreshold =
	| DashboardtypesAxisThresholdDTO
	| DashboardtypesScatterPlotThresholdDTO
	| DashboardtypesComparisonThresholdDTO
	| DashboardtypesTableThresholdDTO
	| DashboardtypesGeoMapThresholdDTO;

/**
 * Each section ↔ one slice of the panel spec it edits. Most slices live under
 * `spec.plugin.spec.<key>`; `contextLinks` is panel-level (`spec.links`).
 */
// Superset spanning every kind's formatting DTO; the `controls` bag gates which
// fields a kind actually writes.
export type PanelFormattingSlice = DashboardtypesPanelFormattingDTO &
	Pick<DashboardtypesTableFormattingDTO, 'columnUnits'>;

/** One query's overrides, a superset spanning every kind's DTO. */
export type QueryAppearanceSlice = DashboardtypesTimeSeriesQueryAppearanceDTO &
	Pick<DashboardtypesAreaQueryAppearanceDTO, 'fillOpacity'>;

/** Superset spanning every kind's chart-appearance DTO. */
export interface PanelChartAppearanceSlice {
	lineStyle?: DashboardtypesLineStyleDTO;
	lineInterpolation?: DashboardtypesLineInterpolationDTO;
	/** Area's wire enum is a nominally distinct subset with the same members. */
	fillMode?: DashboardtypesFillModeDTO;
	fillOpacity?: DashboardtypesFillOpacityDTO;
	showPoints?: boolean;
	spanGaps?: DashboardtypesSpanGapsDTO;
	/** The heatmap's cell colour ramp, or the geo map's value ramp. */
	colors?: DashboardtypesHeatmapColorsDTO & DashboardtypesGeoMapColorsDTO;
	/** Scatter Plot's dot size and opacity. */
	points?: DashboardtypesScatterPlotPointsDTO;
	/** Distribution's percentile markers. */
	percentiles?: DashboardtypesDistributionPercentilesDTO;
	/** Geo Map's circle radius range. */
	bubbles?: DashboardtypesGeoMapBubblesDTO;
	/** Geo Map's shape names; unset shows them. */
	labels?: boolean | null;
	/** Per-query overrides, by column key. */
	queries?: Record<string, QueryAppearanceSlice> | null;
}

/** Geo Map edits `location` and `map` together: what a row is decides the area and layer. */
export type GeoMapPlacementSlice = Pick<
	DashboardtypesGeoMapPanelSpecDTO,
	'location' | 'map'
>;

/** Superset spanning every kind's visualization DTO. */
export interface PanelVisualizationSlice {
	timePreference?: DashboardtypesTimePreferenceDTO;
	/** Bar stacking; a kind declares this or `stack`, never both. */
	stackedBarChart?: boolean;
	/** Area or Distribution stacking; Distribution's wire enum is nominally distinct with the same members. */
	stack?: DashboardtypesStackModeDTO;
	fillSpans?: boolean;
}

// Superset of every kind's axes DTO, gated by the `controls` bag. Partial: the server
// fills in what the editor leaves out.
export type PanelAxesSlice = Partial<DashboardtypesAxesDTO> &
	DashboardtypesHeatmapAxesDTO;

export interface SectionSpecMap {
	[SectionKind.Formatting]: PanelFormattingSlice; // spec.plugin.spec.formatting
	[SectionKind.Axes]: PanelAxesSlice; // spec.plugin.spec.axes
	[SectionKind.Legend]: DashboardtypesLegendDTO; // spec.plugin.spec.legend
	[SectionKind.ChartAppearance]: PanelChartAppearanceSlice; // spec.plugin.spec.chartAppearance
	[SectionKind.Buckets]: DashboardtypesHistogramBucketsDTO; // spec.plugin.spec.histogramBuckets
	// spec.plugin.spec.visualization — typed as the superset of every kind's shape;
	// the `controls` bag gates which fields each kind writes.
	[SectionKind.Visualization]: PanelVisualizationSlice;
	[SectionKind.Thresholds]: AnyThreshold[]; // spec.plugin.spec.thresholds (variant picks the editor)
	[SectionKind.ContextLinks]: DashboardtypesLinkDTO[]; // spec.links (PANEL-level)
	[SectionKind.Columns]: TelemetrytypesTelemetryFieldKeyDTO[]; // spec.plugin.spec.selectFields (List)
	[SectionKind.TextLayout]: DashboardtypesTextPresentationDTO; // spec.plugin.spec.presentation (Text)
	[SectionKind.PanelHeader]: DashboardtypesHeaderOptionsDTO; // spec.plugin.spec.headerOptions (Text)
	[SectionKind.Dimensions]: DashboardtypesScatterPlotDimensionsDTO; // spec.plugin.spec.dimensions (Scatter Plot)
	[SectionKind.ScatterAxes]: DashboardtypesScatterPlotAxesDTO; // spec.plugin.spec.axes (Scatter Plot)
	[SectionKind.DistributionAxes]: DashboardtypesDistributionAxesDTO; // spec.plugin.spec.axes (Distribution)
	[SectionKind.Location]: GeoMapPlacementSlice; // spec.plugin.spec.location + .map (Geo Map)
	[SectionKind.Appearance]: DashboardtypesTopListAppearanceDTO; // spec.plugin.spec.appearance (Top List)
}

/**
 * Controlled sections — a kind exposes a subset of the section's controls (V2
 * analogue of V1's `allowSoftMinMax` / `allowLegendColors` flags).
 */
export interface SectionControls {
	[SectionKind.Formatting]: {
		unit?: boolean;
		decimals?: boolean;
		columnUnits?: boolean;
	};
	// minMax → softMin/softMax; y → the heatmap's bucket-axis scale, whose domain
	// comes from the response and so takes no soft bounds.
	// side → the primary axis's edge; secondary → the `axes.secondary[]` list, whose
	// stack mode shows only with `secondaryStackModes`, the modes it offers.
	[SectionKind.Axes]: {
		minMax?: boolean;
		logScale?: boolean;
		y?: boolean;
		side?: boolean;
		secondary?: boolean;
		secondaryStackModes?: DashboardtypesStackModeDTO[];
	};
	[SectionKind.Legend]: {
		position?: boolean;
		// colors → customColors; the resolver supplies the labels overrides are keyed by,
		// so a kind can't offer color overrides with nothing to color
		colors?: LegendSeriesResolver;
	};
	[SectionKind.ChartAppearance]: {
		lineStyle?: boolean;
		lineInterpolation?: boolean;
		fillMode?: boolean;
		/**
		 * Declaring it also marks the kind always-filled: `fillMode` drops `none` to match
		 * the narrower `AreaFillMode` wire enum the save API validates against.
		 */
		fillOpacity?: boolean;
		showPoints?: boolean;
		spanGaps?: boolean;
		// colors → the heatmap's cell colour ramp; nothing else here applies to a grid.
		colors?: boolean;
		/** Scatter Plot's dots: one size, or a min/max range when a size column is bound. */
		points?: boolean;
		/** Distribution's percentile markers: on/off and which ones. */
		percentiles?: boolean;
		/** Geo Map's value ramp: palette, scale, steps and a value range. */
		mapColors?: boolean;
		/** Geo Map's circle radius range. */
		bubbles?: boolean;
		/** Geo Map's shape names. */
		labels?: boolean;
		/**
		 * Each query can override the line controls above. `canStack` marks a kind whose
		 * stacked series take the stack-wide ones from the panel.
		 */
		queries?: { canStack?: boolean };
	};
	[SectionKind.Buckets]: {
		count?: boolean;
		width?: boolean;
		mergeQueries?: boolean;
	};
	// switchPanelKind → the visualization-type switcher (every kind, so you can switch
	// away from any panel); stacking → stackedBarChart (Bar); stackMode → stack
	// (Area); bucketStack → stack (Distribution); fillSpans → fill gaps with 0
	// (TimeSeries / Area).
	[SectionKind.Visualization]: {
		switchPanelKind: boolean;
		timePreference?: boolean;
		stacking?: boolean;
		stackMode?: boolean;
		bucketStack?: boolean;
		fillSpans?: boolean;
	};
	// Editor discriminator (not a spec field): which threshold variant a kind edits.
	// axis → a `label` threshold picks the axis it marks.
	[SectionKind.Thresholds]: {
		variant?: ThresholdVariant;
		axis?: ThresholdAxisPicker;
	};
	[SectionKind.Appearance]: {
		showRank?: boolean;
		showShare?: boolean;
		barColor?: boolean;
	};
}

export type ControlledSectionKind = keyof SectionControls;

/** Atomic sections — no sub-controls; a kind either shows them or not. */
export type AtomicSectionKind =
	| SectionKind.ContextLinks
	| SectionKind.Columns
	| SectionKind.TextLayout
	| SectionKind.PanelHeader
	| SectionKind.Dimensions
	| SectionKind.ScatterAxes
	| SectionKind.DistributionAxes
	| SectionKind.Location;

/** Predicate to hide a section from the current spec; returning true removes it. */
export type SectionVisibilityPredicate = (
	spec: DashboardtypesPanelSpecDTO,
) => boolean;

/**
 * What a kind declares in `kinds/<Kind>/sections.ts`: a controlled section with
 * its `controls` subset, or an atomic section bare (`{ kind }`).
 */
export type SectionConfig =
	| {
			[K in ControlledSectionKind]: {
				kind: K;
				controls: SectionControls[K];
				isHidden?: SectionVisibilityPredicate;
			};
	  }[ControlledSectionKind]
	| { kind: AtomicSectionKind; isHidden?: SectionVisibilityPredicate };

// Per-section title + sidebar icon. Pure data; the editor component + spec lens
// live in the ConfigPane section registry.
export const SECTION_METADATA = {
	[SectionKind.Formatting]: { title: 'Formatting & Units', icon: PencilRuler },
	[SectionKind.Axes]: { title: 'Axes', icon: Scale3D },
	[SectionKind.Legend]: { title: 'Legend', icon: Signpost },
	[SectionKind.ChartAppearance]: { title: 'Chart appearance', icon: Palette },
	[SectionKind.Visualization]: { title: 'Visualization', icon: Wallpaper },
	[SectionKind.Buckets]: { title: 'Buckets', icon: BarChart },
	[SectionKind.Thresholds]: { title: 'Thresholds', icon: Antenna },
	[SectionKind.ContextLinks]: { title: 'Context Links', icon: Link2 },
	[SectionKind.Columns]: { title: 'Columns', icon: Columns3 },
	[SectionKind.TextLayout]: { title: 'Panel appearance', icon: AlignLeft },
	[SectionKind.PanelHeader]: { title: 'Panel header', icon: PanelTop },
	[SectionKind.Dimensions]: { title: 'Dimensions', icon: Crosshair },
	[SectionKind.ScatterAxes]: { title: 'Axes', icon: Scale3D },
	[SectionKind.DistributionAxes]: { title: 'Axes', icon: Scale3D },
	[SectionKind.Location]: { title: 'Location', icon: MapPin },
	[SectionKind.Appearance]: { title: 'Appearance', icon: Palette },
} as const satisfies Record<SectionKind, SectionMetadata>;

/**
 * Props every section editor receives: its slice (`value`), an `onChange`, and
 * (controlled sections only) the per-kind `controls` subset.
 */
export type SectionEditorProps<K extends SectionKind> = {
	value: SectionSpecMap[K] | undefined;
	/** The kind's seeded value for this slice; what an unset field renders as. */
	defaultValue?: SectionSpecMap[K];
	/** The slice as last saved; Reset and changed markers compare against it. */
	savedValue?: SectionSpecMap[K];
	onChange: (next: SectionSpecMap[K]) => void;
} & (K extends ControlledSectionKind
	? { controls: SectionControls[K] }
	: unknown);
