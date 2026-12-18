import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTooltip, useTooltipInPortal } from '@visx/tooltip';
import cx from 'classnames';
import { useResizeObserver } from 'hooks/useDimensions';
import { LegendPosition } from 'lib/uPlotV2/components/types';

import GeoMapTooltip from './components/GeoMapTooltip/GeoMapTooltip';
import MapLegend from './components/MapLegend/MapLegend';
import MapStatus from './components/MapStatus/MapStatus';
import ZoomControls from './components/ZoomControls/ZoomControls';
import { useGeoMapScales } from './hooks/useGeoMapScales';
import { useGeoMapShapes } from './hooks/useGeoMapShapes';
import { formatCoordinates } from './utils/coordinates';
import { findShapeAt } from './utils/olFeatures';
import { pointAsDatum } from './utils/scales';
import { GeoMapProps, GeoMapSelection } from './types';
import { useOlLayers } from './hooks/useOlLayers';
import { useOlMap } from './hooks/useOlMap';
import { useOlPointer } from './hooks/useOlPointer';
import { useOlPointsLayer } from './hooks/useOlPointsLayer';
import { useOlView } from './hooks/useOlView';
import { OlPalette, readPalette } from './utils/olStyles';

import styles from './GeoMap.module.scss';

export default function GeoMap({
	data,
	points,
	view,
	country,
	projection,
	layer,
	colors,
	bubbleRadius,
	formatValue,
	valueLabel,
	sizeMetric,
	showLabels = true,
	colorKeys,
	legendPosition = LegendPosition.BOTTOM,
	isDarkMode,
	tooltipActions,
	tooltipHint,
}: GeoMapProps): JSX.Element {
	const wrapperRef = useRef<HTMLDivElement>(null);
	const mapAreaRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLDivElement>(null);
	const { width, height } = useResizeObserver(mapAreaRef, 100);
	const [palette, setPalette] = useState<OlPalette | null>(null);

	const {
		tooltipOpen,
		tooltipLeft,
		tooltipTop,
		tooltipData,
		showTooltip,
		hideTooltip,
	} = useTooltip<string>();
	const { containerRef, TooltipInPortal } = useTooltipInPortal({
		scroll: true,
		detectBounds: true,
	});

	// On the points layer the scales colour and size points, keyed by point id.
	const scaleData = useMemo(
		() => (layer === 'points' ? (points ?? []).map(pointAsDatum) : data),
		[layer, points, data],
	);
	const { resolver, valueByCode, sizeByCode, radiusFor, fillFor } =
		useGeoMapScales(
			scaleData,
			colors,
			bubbleRadius,
			isDarkMode,
			Boolean(sizeMetric),
		);
	const maxSize = useMemo(
		() => [...sizeByCode.values()].reduce((max, size) => Math.max(max, size), 0),
		[sizeByCode],
	);
	const { shapes, status, retry } = useGeoMapShapes(view, country);
	const handle = useOlMap(canvasRef);
	const pointsLayer = useOlPointsLayer(handle, layer === 'points');

	useEffect(() => {
		if (wrapperRef.current) {
			setPalette(readPalette(wrapperRef.current));
		}
	}, [isDarkMode]);

	// A click pins the tooltip on its place; hover then leaves it alone.
	const [pinned, setPinned] = useState<GeoMapSelection | null>(null);
	const pinnedRef = useRef(pinned);
	pinnedRef.current = pinned;
	const tooltipElementRef = useRef<HTMLDivElement | null>(null);

	const handleHover = useCallback(
		(code: string | null, clientX: number, clientY: number): void => {
			if (pinnedRef.current) {
				return;
			}
			const rect = mapAreaRef.current?.getBoundingClientRect();
			if (!code || !rect || !valueByCode.has(code)) {
				hideTooltip();
				return;
			}
			showTooltip({
				tooltipData: code,
				tooltipLeft: clientX - rect.left,
				tooltipTop: clientY - rect.top,
			});
		},
		[valueByCode, showTooltip, hideTooltip],
	);

	const pointById = useMemo(
		() =>
			new Map(
				(layer === 'points' ? (points ?? []) : []).map((point) => [
					point.id,
					point,
				]),
			),
		[layer, points],
	);

	const handleSelect = useCallback(
		(code: string, clientX: number, clientY: number): void => {
			const datum = valueByCode.get(code);
			const rect = mapAreaRef.current?.getBoundingClientRect();
			if (!datum || !rect || !tooltipActions) {
				return;
			}
			showTooltip({
				tooltipData: code,
				tooltipLeft: clientX - rect.left,
				tooltipTop: clientY - rect.top,
			});
			setPinned({ datum, point: pointById.get(code), clientX, clientY });
		},
		[valueByCode, pointById, tooltipActions, showTooltip],
	);

	const dismiss = useCallback((): void => {
		setPinned(null);
		hideTooltip();
	}, [hideTooltip]);

	// A refresh that drops the pinned place lets go, or the invisible pin would block
	// hover. Points are keyed by row position, so a reorder can put another place
	// under the same code: that lets go too, rather than mixing two places' actions.
	useEffect((): void => {
		if (!pinned) {
			return;
		}
		const datum = valueByCode.get(pinned.datum.code);
		const point = pointById.get(pinned.datum.code);
		const samePlace =
			datum !== undefined &&
			datum.raw === pinned.datum.raw &&
			(!pinned.point ||
				(point !== undefined &&
					point.lat === pinned.point.lat &&
					point.lon === pinned.point.lon &&
					point.label === pinned.point.label));
		if (!samePlace) {
			dismiss();
		}
	}, [pinned, valueByCode, pointById, dismiss]);

	// Escape, a press outside, a wheel zoom or a page scroll lets go: the card
	// would otherwise stay where the place no longer is.
	useEffect((): (() => void) | undefined => {
		if (!pinned) {
			return undefined;
		}
		const dismissOutside = (event: Event): void => {
			if (!tooltipElementRef.current?.contains(event.target as Node)) {
				dismiss();
			}
		};
		const onKeyDown = (event: KeyboardEvent): void => {
			if (event.key === 'Escape') {
				dismiss();
			}
		};
		const area = mapAreaRef.current;
		document.addEventListener('pointerdown', dismissOutside, true);
		document.addEventListener('keydown', onKeyDown);
		window.addEventListener('scroll', dismissOutside, true);
		area?.addEventListener('wheel', dismiss, { passive: true });
		return (): void => {
			document.removeEventListener('pointerdown', dismissOutside, true);
			document.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('scroll', dismissOutside, true);
			area?.removeEventListener('wheel', dismiss);
		};
	}, [pinned, dismiss]);

	const hovered =
		tooltipOpen && tooltipData ? valueByCode.get(tooltipData) : undefined;
	const hoveredPoint = hovered ? pointById.get(hovered.code) : undefined;
	// A point without a label is named by the shape it falls in.
	const hoveredPlace = useMemo(() => {
		if (!hoveredPoint || hoveredPoint.label || !handle || !shapes) {
			return undefined;
		}
		const code = findShapeAt(
			[handle.layers.members.getSource(), handle.layers.context.getSource()],
			[hoveredPoint.lon, hoveredPoint.lat],
			projection,
		);
		return code ? shapes.nameOf(code) : undefined;
	}, [hoveredPoint, handle, shapes, projection]);

	useOlLayers({
		handle,
		shapes,
		projection,
		data,
		points,
		pointsLayer,
		layer,
		palette,
		fillFor,
		sizeByCode,
		radiusFor,
		hasSizeMetric: Boolean(sizeMetric),
		showLabels,
		hoveredCode: hovered?.code ?? null,
	});
	const zoom = useOlView(
		handle,
		view,
		projection,
		country,
		data,
		width,
		height,
		layer === 'points' ? points : undefined,
	);
	useOlPointer(handle, handleHover, handleSelect, pointsLayer.layer);

	return (
		<div
			className={styles.wrapper}
			ref={wrapperRef}
			data-geo-map
			data-legend-position={legendPosition}
			data-testid="geo-map"
		>
			<div
				className={styles.mapArea}
				ref={(node): void => {
					(mapAreaRef as React.MutableRefObject<HTMLDivElement | null>).current =
						node;
					containerRef(node);
				}}
			>
				<div
					ref={canvasRef}
					className={cx(styles.canvas, { [styles.inert]: pinned })}
					data-testid="geo-map-canvas"
				/>
				{status !== 'ready' && <MapStatus status={status} onRetry={retry} />}
				{status === 'ready' && (
					<ZoomControls
						canZoomIn={zoom.canZoomIn}
						canZoomOut={zoom.canZoomOut}
						onZoomIn={zoom.zoomIn}
						onZoomOut={zoom.zoomOut}
						onReset={zoom.reset}
					/>
				)}
				{hovered && (
					<TooltipInPortal
						left={tooltipLeft}
						top={tooltipTop}
						className={cx(styles.tooltip, { [styles.pinned]: pinned })}
						unstyled
						applyPositionStyle
					>
						<div ref={tooltipElementRef}>
							<GeoMapTooltip
								datum={hovered}
								name={
									hoveredPoint
										? hoveredPoint.label ||
											hoveredPlace ||
											formatCoordinates(hoveredPoint.lat, hoveredPoint.lon)
										: (shapes?.nameOf(hovered.code) ?? hovered.code)
								}
								place={
									hoveredPoint && formatCoordinates(hoveredPoint.lat, hoveredPoint.lon)
								}
								color={fillFor(hovered.code) ?? resolver.colorFor(hovered.value)}
								formatValue={formatValue}
								valueLabel={valueLabel}
								sizeMetric={sizeMetric}
								hint={tooltipHint}
								isPinned={pinned !== null}
								actions={
									pinned && tooltipActions ? tooltipActions(pinned, dismiss) : undefined
								}
							/>
						</div>
					</TooltipInPortal>
				)}
			</div>
			<MapLegend
				resolver={resolver}
				scale={colors.scale}
				formatValue={formatValue}
				markerValue={hovered?.value ?? null}
				valueLabel={valueLabel}
				colorKeys={colorKeys}
				position={legendPosition}
				size={
					sizeMetric && {
						label: sizeMetric.label,
						maxSize,
						radiusFor,
						formatValue: sizeMetric.formatValue,
					}
				}
			/>
		</div>
	);
}
