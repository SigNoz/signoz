import type {
	FC,
	PointerEvent as ReactPointerEvent,
	ReactNode,
	RefObject,
} from 'react';
import type { TooltipInPortalProps } from '@visx/tooltip/lib/hooks/useTooltipInPortal';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import type { LegendPosition } from 'lib/uPlotV2/components/types';
import {
	ColorRampMode,
	ColorRampPalette,
	ColorRampScale,
} from 'lib/visualization/colorRamp/types';

import type { SUBDIVISION_COUNTRY_CODES } from './geo/subdivisionCountries';

export type LonLatBox = [[number, number], [number, number]];

export interface ShapeProperties {
	/**
	 * ISO 3166-1 alpha-2 for a country (`DE`), ISO 3166-2 for a state or
	 * province (`US-CA`). `null` for the few countries without one (Somaliland,
	 * N. Cyprus, Siachen).
	 */
	code: string | null;
	name: string;
	/** `[lon, lat]` bubble anchor. */
	label: [number, number];
}

export interface CountryProperties extends ShapeProperties {
	/**
	 * ISO 3166-1 alpha-3 (`DEU`). `null` for Somaliland, N. Cyprus and Siachen,
	 * which have no ISO code at all, and for Kosovo, whose unofficial `XK` code
	 * has no alpha-3.
	 */
	iso3: string | null;
	/** Bounds of the largest polygon; Fit to data ignores overseas parts. */
	mainland: LonLatBox;
	bounds: LonLatBox;
	regions: GeoMapView[];
}

export type ShapeFeature = Feature<Polygon | MultiPolygon, ShapeProperties>;

export type CountryFeature = Feature<MultiPolygon, CountryProperties>;

/** Countries whose states/provinces ship with the chart (see `geo/subdivisions.ts`). */
export type SubdivisionCountry = (typeof SUBDIVISION_COUNTRY_CODES)[number];

export type GeoMapView =
	| 'world'
	| 'fit'
	| 'africa'
	| 'asia'
	| 'europe'
	| 'north_america'
	| 'south_america'
	| 'oceania'
	| 'country';

export type GeoMapLayer = 'regions' | 'bubbles' | 'points';

export type GeoMapProjection = 'mercator' | 'equal_earth' | 'natural_earth';

export interface GeoMapViewPreset {
	label: string;
	box: LonLatBox;
}

export interface GeoMapDatum {
	/** The shape it colours: a country (`DE`) or a state/province (`US-CA`). */
	code: string;
	value: number;
	/** Group-by value as the query returned it; drilldown filters on this. */
	raw: string;
	/** The second metric, read only when the map has a `sizeMetric`. */
	size?: number | null;
	/** Drawn in place of the palette colour, e.g. a matched threshold's. */
	color?: string;
	/** The row's other values, already formatted; the tooltip lists them. */
	details?: GeoMapDetail[];
}

/** A labelled value from a location's row, shown in its tooltip. */
export interface GeoMapDetail {
	label: string;
	value: string;
}

/** One row placed by latitude and longitude, drawn on the `points` layer. */
export interface GeoMapPoint {
	/** Unique within the map; hover and selection key on it. */
	id: string;
	lat: number;
	lon: number;
	value: number;
	/** The second metric, read only when the map has a `sizeMetric`. */
	size?: number | null;
	/** What the tooltip names it by, e.g. a city; empty names it by the shape it falls in. */
	label: string;
	/** Drawn in place of the palette colour, e.g. a matched threshold's. */
	color?: string;
	/** The row's other values, already formatted; the tooltip lists them. */
	details?: GeoMapDetail[];
}

/** A legend key for colours drawn outside the palette, e.g. a threshold. */
export interface GeoMapColorKey {
	label: string;
	color: string;
}

/** A second metric drawn as bubble size, from each datum's `size`. */
export interface GeoMapSizeMetric {
	label: string;
	formatValue: (value: number) => string;
}

export interface GeoMapColors {
	/** Palette walks a multi-colour ramp; opacity fades `fill` from clear to solid. */
	mode: ColorRampMode;
	palette: ColorRampPalette;
	scale: ColorRampScale;
	steps: number;
	min: number | null;
	max: number | null;
	/** Opacity mode's colour; empty uses the default fill. */
	fill: string;
}

export interface GeoMapSelection {
	datum: GeoMapDatum;
	/** Set on the `points` layer: the point clicked. */
	point?: GeoMapPoint;
}

export interface GeoMapProps {
	data: GeoMapDatum[];
	/** Rows placed by lat/lon; drawn when `layer` is `points`. */
	points?: GeoMapPoint[];
	view: GeoMapView;
	/** Whose states the `country` view draws. */
	country?: SubdivisionCountry;
	projection: GeoMapProjection;
	layer: GeoMapLayer;
	colors: GeoMapColors;
	bubbleRadius: [number, number];
	formatValue: (value: number) => string;
	/** Names the column the colour shows, in the tooltip and beside the colour bar. */
	valueLabel?: string;
	/**
	 * Sizes bubbles by a second metric. On `regions` they are drawn neutral over
	 * the shaded shapes; on `bubbles` they keep the value's colour.
	 */
	sizeMetric?: GeoMapSizeMetric;
	/** Shape names, each shown once it fits inside its shape. Defaults to on. */
	showLabels?: boolean;
	/** Keys for the data's own `color`s, listed after the colour bar. */
	colorKeys?: GeoMapColorKey[];
	/** Below the map (default), or in a column to its right. */
	legendPosition?: LegendPosition;
	isDarkMode: boolean;
	/** Docked under the tooltip a click pins: the actions for the clicked place. */
	tooltipActions?: (
		selection: GeoMapSelection,
		dismiss: () => void,
	) => ReactNode;
	/** What a click does, shown in the tooltip until it is pinned. */
	tooltipHint?: string;
}

export interface UseGeoMapTooltipArgs {
	mapAreaRef: RefObject<HTMLElement>;
	valueByCode: Map<string, GeoMapDatum>;
	/** The points drawn, by id; empty off the points layer. */
	pointById: Map<string, GeoMapPoint>;
	/** A click pins the tooltip, for actions docked under it. */
	pinsOnClick: boolean;
}

export interface UseGeoMapTooltipReturn {
	/** The pinned or hovered place. */
	place?: GeoMapDatum;
	pinned: GeoMapSelection | null;
	left?: number;
	top?: number;
	handleHover: (code: string | null, clientX: number, clientY: number) => void;
	handleSelect: (code: string, clientX: number, clientY: number) => void;
	dismiss: () => void;
	/** The tooltip's `onPointerDownCapture`: a press inside it keeps the pin. */
	onPressInside: (event: ReactPointerEvent) => void;
	/** The element the tooltip is positioned against. */
	containerRef: (element: HTMLElement | null) => void;
	TooltipInPortal: FC<TooltipInPortalProps>;
}
