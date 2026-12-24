import {
	ColorRampMode,
	ColorRampPalette,
	ColorRampScale,
} from 'lib/visualization/colorRamp/types';
import { act, render, screen } from 'tests/test-utils';

import GeoMap from '../GeoMap';
import type { GeoMapDatum, GeoMapPoint, GeoMapProps } from '../types';

type Select = (code: string, clientX: number, clientY: number) => void;
type Hover = (code: string | null, clientX: number, clientY: number) => void;
let mockSelect: Select | undefined;
let mockHover: Hover | undefined;

jest.mock('hooks/useDimensions', () => ({
	useResizeObserver: (): { width: number; height: number } => ({
		width: 400,
		height: 300,
	}),
}));
jest.mock('../hooks/useOlMap', () => ({ useOlMap: (): null => null }));
jest.mock('../hooks/useOlPointsLayer', () => ({
	useOlPointsLayer: (): { layer: null } => ({ layer: null }),
}));
jest.mock('../hooks/useOlLayers', () => ({ useOlLayers: jest.fn() }));
jest.mock('../hooks/useOlView', () => ({
	useOlView: (): Record<string, unknown> => ({
		canZoomIn: false,
		canZoomOut: false,
		zoomIn: jest.fn(),
		zoomOut: jest.fn(),
		reset: jest.fn(),
	}),
}));
jest.mock('../hooks/useGeoMapShapes', () => ({
	useGeoMapShapes: (): Record<string, unknown> => ({
		shapes: null,
		status: 'ready',
		retry: jest.fn(),
	}),
}));
// OpenLayers can't hit-test in jsdom: the test hovers and selects places by code.
jest.mock('../hooks/useOlPointer', () => ({
	useOlPointer: (_handle: unknown, onHover: Hover, onSelect: Select): void => {
		mockHover = onHover;
		mockSelect = onSelect;
	},
}));

const COLORS = {
	mode: ColorRampMode.Palette,
	fill: '',
	palette: ColorRampPalette.Lava,
	scale: ColorRampScale.Linear,
	steps: 8,
	min: null,
	max: null,
};

const REGIONS: GeoMapDatum[] = [
	{ code: 'US', value: 10, raw: 'US' },
	{ code: 'DE', value: 4, raw: 'DE' },
];

const POINTS: GeoMapPoint[] = [
	{ id: '0', lat: 52.52, lon: 13.4, value: 10, label: 'Berlin' },
	{ id: '1', lat: 48.86, lon: 2.35, value: 4, label: 'Paris' },
];

function props(overrides: Partial<GeoMapProps>): GeoMapProps {
	return {
		data: REGIONS,
		view: 'world',
		projection: 'mercator',
		layer: 'regions',
		colors: COLORS,
		bubbleRadius: [4, 20],
		formatValue: (value: number): string => String(value),
		isDarkMode: false,
		tooltipActions: (): JSX.Element => <span data-testid="docked" />,
		...overrides,
	};
}

function select(code: string): void {
	act(() => mockSelect?.(code, 10, 10));
}

function hover(code: string): void {
	act(() => mockHover?.(code, 10, 10));
}

describe('GeoMap pin', () => {
	it('keeps the pin through a refresh of the same place', () => {
		const { rerender } = render(<GeoMap {...props({})} />);
		select('US');
		expect(screen.getByTestId('docked')).toBeInTheDocument();

		rerender(<GeoMap {...props({ data: REGIONS.map((d) => ({ ...d })) })} />);

		expect(screen.getByTestId('docked')).toBeInTheDocument();
	});

	it('lets go when a refresh drops the pinned place, so hover works again', () => {
		const { rerender } = render(<GeoMap {...props({})} />);
		select('US');

		rerender(<GeoMap {...props({ data: REGIONS.slice(1) })} />);
		hover('DE');

		expect(screen.queryByTestId('docked')).not.toBeInTheDocument();
		expect(screen.getByTestId('geo-map-tooltip')).toHaveTextContent('DE');
	});

	it('lets go when a refresh puts another place under the pinned point', () => {
		const pointProps = { layer: 'points' as const, data: [] };
		const { rerender } = render(
			<GeoMap {...props({ ...pointProps, points: POINTS })} />,
		);
		select('0');
		expect(screen.getByTestId('docked')).toBeInTheDocument();

		// Points key on row position, so a reorder moves Paris under id 0.
		const reordered = POINTS.map((point, index) => ({
			...POINTS[1 - index],
			id: point.id,
		}));
		rerender(<GeoMap {...props({ ...pointProps, points: reordered })} />);

		expect(screen.queryByTestId('docked')).not.toBeInTheDocument();
	});
});
