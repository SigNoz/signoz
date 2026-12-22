import { SeriesVisibilityItem } from 'lib/visualization/panels/types';
import { getStoredSeriesVisibility } from 'lib/visualization/panels/utils/legendVisibilityUtils';
import { partialPointsDrawHook } from 'lib/uPlotV2/hooks/partialPointsDrawHook';
import { ThresholdsDrawHookOptions } from 'lib/uPlotV2/hooks/types';
import { thresholdsDrawHook } from 'lib/uPlotV2/hooks/useThresholdsDrawHook';
import { resolveSeriesVisibility } from 'lib/uPlotV2/utils/seriesVisibility';
import { merge } from 'lodash-es';
import noop from 'lodash-es/noop';
import uPlot, { Cursor, Hooks, Options } from 'uplot';

import {
	DEFAULT_CURSOR_CONFIG,
	DEFAULT_HOVER_PROXIMITY_VALUE,
	DEFAULT_PLOT_CONFIG,
	STEP_INTERVAL_MULTIPLIER,
} from '../constants';
import { calculateWidthBasedOnStepInterval } from '../utils';
import { SeriesSpanGapsOption } from '../utils/dataUtils';
import {
	ConfigBuilder,
	ConfigBuilderProps,
	LegendItem,
	PlotMode,
	SelectionPreferencesSource,
	ScaleFormat,
	StackMode,
} from './types';
import { AxisProps, UPlotAxisBuilder } from './UPlotAxisBuilder';
import { ScaleProps, UPlotScaleBuilder } from './UPlotScaleBuilder';
import { SeriesProps, UPlotSeriesBuilder } from './UPlotSeriesBuilder';

/**
 * Type definitions for uPlot option objects
 */
/** Renders a 0–100 number as `50%`, unlike the 0–1 `percentunit`. */
const PERCENT_AXIS_UNIT = 'percent';

const PERCENT_AXIS_MAX = 100;

type LegendConfig = {
	show?: boolean;
	live?: boolean;
	isolate?: boolean;
	[key: string]: unknown;
};

/**
 * Main builder orchestrator for uPlot configuration
 * Manages axes, scales, series, and hooks in a composable way
 */
export class UPlotConfigBuilder extends ConfigBuilder<
	ConfigBuilderProps,
	Partial<Options>
> {
	series: UPlotSeriesBuilder[] = [];

	private selectionPreferencesSource: SelectionPreferencesSource =
		SelectionPreferencesSource.IN_MEMORY;
	private shouldSaveSelectionPreference = false;

	private axes: Record<string, UPlotAxisBuilder> = {};

	private stepInterval: number | undefined;

	readonly scales: UPlotScaleBuilder[] = [];

	private bands: uPlot.Band[] = [];

	/** Stack mode per value scale key; a scale with no entry does not stack. */
	private stackModes: Record<string, StackMode> = {};

	private mode: PlotMode = PlotMode.Aligned;

	private cursor: Cursor | undefined;

	private hooks: Hooks.Arrays = {};

	private plugins: uPlot.Plugin[] = [];

	private padding: [number, number, number, number] | undefined;

	private legend: LegendConfig | undefined;

	private focus: uPlot.Focus | undefined;

	private select: uPlot.Select | undefined;

	private thresholds: Record<string, ThresholdsDrawHookOptions> = {};

	private hasPartialPointsHook = false;

	private tzDate: ((timestamp: number) => Date) | undefined;

	private id: string;

	private onDragSelect: (startTime: number, endTime: number) => void;

	constructor(args: ConfigBuilderProps) {
		super(args);
		const {
			id,
			onDragSelect,
			tzDate,
			selectionPreferencesSource,
			shouldSaveSelectionPreference,
			stepInterval,
		} = args ?? {};
		this.id = id;

		if (tzDate) {
			this.tzDate = tzDate;
		}

		if (selectionPreferencesSource) {
			this.selectionPreferencesSource = selectionPreferencesSource;
		}

		if (shouldSaveSelectionPreference) {
			this.shouldSaveSelectionPreference = shouldSaveSelectionPreference;
		}

		if (stepInterval) {
			this.stepInterval = stepInterval;
		}

		this.onDragSelect = noop;
		if (onDragSelect) {
			this.onDragSelect = onDragSelect;
			this.addHook('setSelect', (self: uPlot): void => {
				const selection = self.select;
				// Only trigger onDragSelect when there's an actual drag range (width > 0)
				// A click without dragging produces width === 0, which should be ignored
				if (selection && selection.width > 0) {
					const startTime = self.posToVal(selection.left, 'x');
					const endTime = self.posToVal(selection.left + selection.width, 'x');

					this.onDragSelect(startTime * 1000, endTime * 1000);
				}
			});
		}
	}

	/**
	 * Get the save selection preferences
	 */
	getShouldSaveSelectionPreference(): boolean {
		return this.shouldSaveSelectionPreference;
	}

	/**
	 * Add or merge an axis configuration
	 */
	addAxis(props: AxisProps): void {
		const { scaleKey } = props;
		if (this.axes[scaleKey]) {
			this.axes[scaleKey].merge?.(props);
			return;
		}
		this.axes[scaleKey] = new UPlotAxisBuilder(props);
	}

	/** Drives the fill bands, the percent axis unit and the percent range below. */
	setStackMode(stackMode: StackMode, scaleKey = 'y'): void {
		this.stackModes[scaleKey] = stackMode;
	}

	getStackMode(scaleKey = 'y'): StackMode {
		return this.stackModes[scaleKey] ?? StackMode.None;
	}

	getStackModes(): Record<string, StackMode> {
		return { ...this.stackModes };
	}

	hasStacking(): boolean {
		return Object.values(this.stackModes).some((mode) => mode !== StackMode.None);
	}

	setMode(mode: PlotMode): void {
		this.mode = mode;
	}

	/**
	 * Add or merge a scale configuration
	 */
	addScale(props: ScaleProps): void {
		const current = this.scales.find((v) => v.props.scaleKey === props.scaleKey);
		if (current) {
			current.merge?.(props);
			return;
		}
		this.scales.push(new UPlotScaleBuilder(props));
	}

	/**
	 * Add a series configuration
	 */
	addSeries(props: SeriesProps): void {
		this.series.push(new UPlotSeriesBuilder(props));
		if (props.partialTimestamps?.size && !this.hasPartialPointsHook) {
			this.hasPartialPointsHook = true;
			this.addHook('draw', partialPointsDrawHook);
		}
	}

	getSeriesSpanGapsOptions(): SeriesSpanGapsOption[] {
		return this.series.map((s) => {
			const { spanGaps } = s.props;
			return { spanGaps };
		});
	}

	/**
	 * Add a hook for extensibility
	 */
	addHook<T extends keyof Hooks.Defs>(type: T, hook: Hooks.Defs[T]): () => void {
		if (!this.hooks[type]) {
			this.hooks[type] = [];
		}
		(this.hooks[type] as Hooks.Defs[T][]).push(hook);

		// Return a function to remove the hook when the component unmounts
		return (): void => {
			const idx = (this.hooks[type] as Hooks.Defs[T][]).indexOf(hook);
			if (idx !== -1) {
				(this.hooks[type] as Hooks.Defs[T][]).splice(idx, 1);
			}
		};
	}

	/**
	 * Add a plugin
	 */
	addPlugin(plugin: uPlot.Plugin): void {
		this.plugins.push(plugin);
	}

	/**
	 * Add thresholds configuration
	 */
	addThresholds(options: ThresholdsDrawHookOptions): void {
		if (!this.thresholds[options.scaleKey]) {
			this.thresholds[options.scaleKey] = options;
			this.addHook('draw', thresholdsDrawHook(options));
		}
	}

	/**
	 * Set bands for stacked charts
	 */
	setBands(bands: uPlot.Band[]): void {
		this.bands = bands;
	}

	/**
	 * The panel's own limits are in the source unit, which means nothing once values are
	 * normalised. Soft rather than hard, so mixed-sign shares outside 0–100 stay visible.
	 */
	private resolveScale(scale: UPlotScaleBuilder): UPlotScaleBuilder {
		if (this.getStackMode(scale.props.scaleKey) !== StackMode.Percent) {
			return scale;
		}
		return new UPlotScaleBuilder({
			...scale.props,
			min: undefined,
			max: undefined,
			softMin: 0,
			softMax: PERCENT_AXIS_MAX,
			// Thresholds still draw, but a 500ms one must not stretch the axis to 0–500.
			thresholds: undefined,
		});
	}

	/** Explicit bands win; otherwise a stack fills between consecutive series on the same scale. */
	private resolveBands(): uPlot.Band[] | undefined {
		if (this.bands.length > 0) {
			return this.bands;
		}
		if (!this.hasStacking() || this.series.length < 2) {
			return undefined;
		}
		const bands: uPlot.Band[] = [];
		this.series.forEach((series, index) => {
			if (this.getStackMode(series.props.scaleKey) === StackMode.None) {
				return;
			}
			const nextIndex = this.series.findIndex(
				(candidate, candidateIndex) =>
					candidateIndex > index &&
					candidate.props.scaleKey === series.props.scaleKey,
			);
			if (nextIndex !== -1) {
				// uPlot series are 1-based (index 0 is the timestamp axis).
				bands.push({ series: [index + 1, nextIndex + 1] });
			}
		});
		return bands.length > 0 ? bands : undefined;
	}

	/** Unit of each value scale, keyed by scale key; the source of truth for tooltips and legends. */
	getScaleUnits(): Record<string, string> {
		const units: Record<string, string> = {};
		Object.values(this.axes).forEach(({ props }) => {
			if (props.scaleKey !== 'x' && props.yAxisUnit) {
				units[props.scaleKey] = props.yAxisUnit;
			}
		});
		return units;
	}

	/** Unit and decimals of each value scale, in axis order; the source of truth for tooltips. */
	getScaleFormats(): Record<string, ScaleFormat> {
		const formats: Record<string, ScaleFormat> = {};
		Object.values(this.axes).forEach(({ props }) => {
			if (props.scaleKey !== 'x') {
				formats[props.scaleKey] = {
					label: props.title ?? props.label,
					unit: props.yAxisUnit,
					decimalPrecision: props.decimalPrecision,
				};
			}
		});
		return formats;
	}

	private hasMultipleValueAxes(): boolean {
		return (
			Object.values(this.axes).filter(
				({ props }) => props.scaleKey !== 'x' && props.show !== false,
			).length > 1
		);
	}

	/**
	 * Set cursor configuration
	 */
	setCursor(cursor: Cursor): void {
		this.cursor = merge({}, this.cursor, cursor);
	}

	/**
	 * Set padding
	 */
	setPadding(padding: [number, number, number, number]): void {
		this.padding = padding;
	}

	/**
	 * Set legend configuration
	 */
	setLegend(legend: LegendConfig): void {
		this.legend = legend;
	}

	/**
	 * Set focus configuration
	 */
	setFocus(focus: uPlot.Focus): void {
		this.focus = focus;
	}

	/**
	 * Set select configuration
	 */
	setSelect(select: uPlot.Select): void {
		this.select = select;
	}

	/**
	 * Set timezone date function
	 */
	setTzDate(tzDate: (timestamp: number) => Date): void {
		this.tzDate = tzDate;
	}

	/**
	 * Returns stored series visibility by index from localStorage when preferences source is LOCAL_STORAGE, otherwise null.
	 */
	private getStoredVisibility(): SeriesVisibilityItem[] | null {
		if (
			this.id &&
			this.selectionPreferencesSource === SelectionPreferencesSource.LOCAL_STORAGE
		) {
			return getStoredSeriesVisibility(this.id);
		}
		return null;
	}

	/**
	 * Derive visibility resolution state from stored preferences and current series:
	 * - visibleStoredLabels: labels that should always be visible
	 * - hiddenStoredLabels: labels that should always be hidden
	 * - hasActivePreference: whether a "mix" preference applies to new labels
	 */
	// eslint-disable-next-line sonarjs/cognitive-complexity
	private getVisibilityResolutionState(): {
		visibleStoredLabels: Set<string>;
		hiddenStoredLabels: Set<string>;
		hasActivePreference: boolean;
	} {
		const seriesVisibilityState = this.getStoredVisibility();
		if (!seriesVisibilityState || seriesVisibilityState.length === 0) {
			return {
				visibleStoredLabels: new Set<string>(),
				hiddenStoredLabels: new Set<string>(),
				hasActivePreference: false,
			};
		}

		// Single pass over stored items to derive:
		// - visibleStoredLabels: any label that is ever stored as visible
		// - hiddenStoredLabels: labels that are only ever stored as hidden
		// - hasMixPreference: there is at least one visible and one hidden entry
		const visibleStoredLabels = new Set<string>();
		const hiddenStoredLabels = new Set<string>();
		let hasAnyVisible = false;
		let hasAnyHidden = false;

		for (const { label, show } of seriesVisibilityState) {
			if (show) {
				hasAnyVisible = true;
				visibleStoredLabels.add(label);
				// If a label is ever visible, it should not be treated as "only hidden"
				if (hiddenStoredLabels.has(label)) {
					hiddenStoredLabels.delete(label);
				}
			} else {
				hasAnyHidden = true;
				// Only track as hidden if we have not already seen it as visible
				if (!visibleStoredLabels.has(label)) {
					hiddenStoredLabels.add(label);
				}
			}
		}

		const hasMixPreference = hasAnyVisible && hasAnyHidden;

		// Current series labels in this chart.
		const currentSeriesLabels = this.series.map(
			(s: UPlotSeriesBuilder) => s.getConfig().label ?? '',
		);

		// Check if any stored "visible" label exists in the current series list.
		const hasVisibleIntersection =
			visibleStoredLabels.size > 0 &&
			currentSeriesLabels.some((label) => visibleStoredLabels.has(label));

		// Active preference only when there is a mix AND at least one visible
		// stored label is present in the current series list.
		const hasActivePreference = hasMixPreference && hasVisibleIntersection;

		// We apply stored visibility in two cases:
		// - There is an active preference (mix + intersection), OR
		// - There is no mix (all true or all false) – preserve legacy behavior.
		const shouldApplyStoredVisibility = !hasMixPreference || hasActivePreference;

		if (!shouldApplyStoredVisibility) {
			return {
				visibleStoredLabels: new Set<string>(),
				hiddenStoredLabels: new Set<string>(),
				hasActivePreference,
			};
		}

		return {
			visibleStoredLabels,
			hiddenStoredLabels,
			hasActivePreference,
		};
	}

	/**
	 * Get legend items with visibility state restored from localStorage if available
	 */
	getLegendItems(): Record<number, LegendItem> {
		const { visibleStoredLabels, hiddenStoredLabels, hasActivePreference } =
			this.getVisibilityResolutionState();
		const scaleUnits = this.hasMultipleValueAxes() ? this.getScaleUnits() : {};

		return this.series.reduce(
			(acc, s: UPlotSeriesBuilder, index: number) => {
				const seriesConfig = s.getConfig();
				const label = seriesConfig.label ?? '';
				const unit = scaleUnits[seriesConfig.scale ?? ''];
				// +1 because uPlot series 0 is x-axis/time; data series are at 1, 2, ... (also matches stored visibility[0]=time, visibility[1]=first data, ...)
				const seriesIndex = index + 1;
				const show = resolveSeriesVisibility({
					seriesShow: seriesConfig.show,
					seriesLabel: label,
					visibleStoredLabels,
					hiddenStoredLabels,
					hasActivePreference,
				});

				acc[seriesIndex] = {
					seriesIndex,
					color: seriesConfig.stroke,
					label,
					show,
					...(unit && { unit }),
				};

				return acc;
			},
			{} as Record<number, LegendItem>,
		);
	}

	/**
	 * Get the id for the builder
	 */
	getId(): string {
		return this.id;
	}

	/**
	 * Get cursor configuration
	 */
	getCursorConfig(): Cursor {
		if (this.stepInterval) {
			const cursorConfig = {
				...DEFAULT_CURSOR_CONFIG,
				hover: {
					...DEFAULT_CURSOR_CONFIG.hover,
					prox: this.stepInterval
						? (uPlotInstance: uPlot): number => {
								const width = calculateWidthBasedOnStepInterval({
									uPlotInstance,
									stepInterval: this.stepInterval ?? 0,
								});
								return width * STEP_INTERVAL_MULTIPLIER;
							}
						: DEFAULT_HOVER_PROXIMITY_VALUE,
				},
			};
			return merge({}, DEFAULT_CURSOR_CONFIG, cursorConfig, this.cursor);
		}
		return merge({}, DEFAULT_CURSOR_CONFIG, this.cursor);
	}

	/**
	 * Build the final uPlot.Options configuration
	 */
	getConfig(): Partial<Options> {
		const config: Partial<Options> = {
			...DEFAULT_PLOT_CONFIG,
		};

		const { visibleStoredLabels, hiddenStoredLabels, hasActivePreference } =
			this.getVisibilityResolutionState();

		config.series = [
			{ value: (): string => '', label: 'Timestamp' }, // Base series for timestamp
			...this.series.map((s) => {
				const series = s.getConfig();
				// Stored visibility[0] is x-axis/time; data series start at visibility[1]
				const visible = resolveSeriesVisibility({
					seriesShow: series.show,
					seriesLabel: series.label ?? '',
					visibleStoredLabels,
					hiddenStoredLabels,
					hasActivePreference,
				});
				return {
					...series,
					show: visible,
				};
			}),
		];
		config.axes = Object.entries(this.axes).map(([scaleKey, axis]) => {
			if (this.getStackMode(scaleKey) !== StackMode.Percent) {
				return axis.getConfig();
			}
			// Ticks read as percentages; the panel unit still applies to tooltips and
			// thresholds, so build from a copy rather than touching the axis props.
			return new UPlotAxisBuilder({
				...axis.props,
				yAxisUnit: PERCENT_AXIS_UNIT,
			}).getConfig();
		});
		config.scales = this.scales.reduce(
			(acc, s) => ({ ...acc, ...this.resolveScale(s).getConfig() }),
			{} as Record<string, uPlot.Scale>,
		);

		if (this.mode === PlotMode.Faceted) {
			config.mode = this.mode as number as uPlot.Mode;
		}

		config.hooks = this.hooks;
		config.select = this.select;

		config.cursor = this.getCursorConfig();
		config.tzDate = this.tzDate;
		config.plugins = this.plugins.length > 0 ? this.plugins : undefined;
		config.bands = this.resolveBands();

		if (Array.isArray(this.padding)) {
			config.padding = this.padding;
		}
		if (this.legend) {
			config.legend = this.legend;
		}
		if (this.focus) {
			config.focus = this.focus;
		}

		return config;
	}
}
