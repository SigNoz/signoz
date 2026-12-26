import React from 'react';
import { VirtuosoMockContext } from 'react-virtuoso';
import userEvent from '@testing-library/user-event';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { render, RenderResult, screen, within } from 'tests/test-utils';
import uPlot from 'uplot';

import { IRenderTooltipFooterArgs, TooltipContentItem } from '../../types';
import Tooltip from '../Tooltip';

type MockVirtuosoProps = {
	data: TooltipContentItem[];
	itemContent: (index: number, item: TooltipContentItem) => React.ReactNode;
	className?: string;
	style?: React.CSSProperties;
	totalListHeightChanged?: (height: number) => void;
	'data-testid'?: string;
};

let mockTotalListHeight = 200;

jest.mock('react-virtuoso', () => {
	const actual = jest.requireActual('react-virtuoso');

	return {
		...actual,
		Virtuoso: ({
			data,
			itemContent,
			className,
			style,
			totalListHeightChanged,
			'data-testid': dataTestId,
		}: MockVirtuosoProps): JSX.Element => {
			if (totalListHeightChanged) {
				// Simulate Virtuoso reporting total list height
				totalListHeightChanged(mockTotalListHeight);
			}

			return (
				<div className={className} style={style} data-testid={dataTestId}>
					{data.map((item, index) => (
						<div key={item.label ?? index.toString()}>{itemContent(index, item)}</div>
					))}
				</div>
			);
		},
	};
});

jest.mock('hooks/useDarkMode', () => ({
	useIsDarkMode: jest.fn(),
}));

const mockUseIsDarkMode = useIsDarkMode as jest.MockedFunction<
	typeof useIsDarkMode
>;

type TooltipTestProps = React.ComponentProps<typeof Tooltip>;

function createTooltipContent(
	overrides: Partial<TooltipContentItem> = {},
): TooltipContentItem {
	return {
		label: 'Series A',
		value: 10,
		tooltipValue: '10',
		color: '#ff0000',
		isActive: true,
		...overrides,
	};
}

function createUPlotInstance(cursorIdx: number | null, timestamp = 1): uPlot {
	return {
		data: [[timestamp], []],
		cursor: { idx: cursorIdx },
		// The rest of the uPlot fields are not used by Tooltip
	} as unknown as uPlot;
}

function renderTooltip(props: Partial<TooltipTestProps> = {}): RenderResult {
	const defaultProps: TooltipTestProps = {
		id: 'tooltip-1',
		uPlotInstance: createUPlotInstance(null),
		timezone: { value: 'UTC', name: 'UTC', offset: '0', searchIndex: '0' },
		content: [],
		showTooltipHeader: true,
		// TooltipRenderArgs (not used directly in component but required by type)
		dataIndexes: [],
		seriesIndex: null,
		isPinned: false,
		dismiss: jest.fn(),
		viaSync: false,
	} as TooltipTestProps;

	return render(
		<VirtuosoMockContext.Provider value={{ viewportHeight: 300, itemHeight: 38 }}>
			<Tooltip {...defaultProps} {...props} />
		</VirtuosoMockContext.Provider>,
	);
}

describe('Tooltip', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockUseIsDarkMode.mockReturnValue(false);
		mockTotalListHeight = 200;
	});

	it('renders header title when showTooltipHeader is true and cursor index is present', () => {
		const uPlotInstance = createUPlotInstance(0);

		renderTooltip({ uPlotInstance });

		const expectedTitle = dayjs(1 * 1000)
			.tz('UTC')
			.format(DATE_TIME_FORMATS.MONTH_DATETIME_SECONDS);

		expect(screen.getByText(expectedTitle)).toBeInTheDocument();
	});

	it('marks the header partial when a visible series has a partial bucket at the cursor', () => {
		const withSeries = (series: unknown[]): uPlot =>
			Object.assign(createUPlotInstance(0), { series });
		const partial = { show: true, partialTimestamps: new Set([1]) };

		const { unmount } = renderTooltip({
			uPlotInstance: withSeries([{}, partial]),
		});
		expect(screen.getByTestId('uplot-tooltip-header-partial')).toHaveTextContent(
			'(partial)',
		);
		unmount();

		renderTooltip({
			uPlotInstance: withSeries([{}, { ...partial, show: false }]),
		});
		expect(
			screen.queryByTestId('uplot-tooltip-header-partial'),
		).not.toBeInTheDocument();
	});

	it('drops the date from the header title for a point on the current day', () => {
		const todayTimestamp = dayjs().tz('UTC').startOf('hour').unix();
		const uPlotInstance = createUPlotInstance(0, todayTimestamp);

		renderTooltip({ uPlotInstance });

		const expectedTitle = dayjs(todayTimestamp * 1000)
			.tz('UTC')
			.format(DATE_TIME_FORMATS.TIME_SECONDS);

		expect(screen.getByText(expectedTitle)).toBeInTheDocument();
	});

	it('does not render header when showTooltipHeader is false', () => {
		const uPlotInstance = createUPlotInstance(0);

		renderTooltip({ uPlotInstance, showTooltipHeader: false });

		const unexpectedTitle = dayjs(1 * 1000)
			.tz('UTC')
			.format(DATE_TIME_FORMATS.MONTH_DATETIME_SECONDS);

		expect(screen.queryByText(unexpectedTitle)).not.toBeInTheDocument();
	});

	it('renders single active item in header only, without a list', () => {
		const uPlotInstance = createUPlotInstance(null);
		const content = [createTooltipContent({ isActive: true })];

		renderTooltip({ uPlotInstance, content });

		// Active item is shown in the header, not duplicated in a list
		expect(screen.queryByTestId('uplot-tooltip-list')).toBeNull();
		expect(screen.getByTestId('uplot-tooltip-pinned')).toBeInTheDocument();
		const pinnedContent = screen.getByTestId('uplot-tooltip-pinned-content');
		expect(pinnedContent).toHaveTextContent('Series A');
		expect(pinnedContent).toHaveTextContent('10');
	});

	it('renders list when multiple series are present', () => {
		const uPlotInstance = createUPlotInstance(null);
		const content = [
			createTooltipContent({ isActive: true }),
			createTooltipContent({ label: 'Series B', isActive: false }),
		];

		renderTooltip({ uPlotInstance, content });

		expect(screen.getByTestId('uplot-tooltip-list')).toBeInTheDocument();
	});

	it('rules off every axis group in the list but the first', () => {
		renderTooltip({
			content: [
				createTooltipContent({ groupLabel: 'Traffic' }),
				createTooltipContent({ label: 'Series B' }),
				createTooltipContent({ label: 'Series C', groupLabel: 'Latency' }),
			],
		});

		const labels = within(
			screen.getByTestId('uplot-tooltip-list'),
		).getAllByTestId('uplot-tooltip-group-label');
		expect(labels.map((label) => label.dataset.hasDivider)).toStrictEqual([
			'false',
			'true',
		]);
	});

	it('names the active row axis in the header when the row does not head its axis', () => {
		renderTooltip({
			content: [
				createTooltipContent({
					groupLabel: 'Traffic',
					axisLabel: 'Traffic',
					isActive: false,
				}),
				createTooltipContent({
					label: 'Series B',
					axisLabel: 'Traffic',
					isActive: true,
				}),
			],
		});

		expect(
			within(screen.getByTestId('uplot-tooltip-pinned-item')).getByTestId(
				'uplot-tooltip-group-label',
			),
		).toHaveTextContent('Traffic');
	});

	it('does not render tooltip list when content is empty', () => {
		const uPlotInstance = createUPlotInstance(null);

		renderTooltip({ uPlotInstance, content: [] });

		const list = screen.queryByTestId('uplot-tooltip-list');

		expect(list).toBeNull();
	});

	it('sets tooltip list height based on content length, height returned by Virtuoso', () => {
		const uPlotInstance = createUPlotInstance(null);
		const content = [createTooltipContent(), createTooltipContent()];

		renderTooltip({ uPlotInstance, content });

		const list = screen.getByTestId('uplot-tooltip-list');
		// Measured height (200) + the scroll viewport's vertical padding (16)
		expect(list).toHaveStyle({ height: '216px' });
	});

	it('sets tooltip list height based on content length when Virtuoso reports 0 height', () => {
		const uPlotInstance = createUPlotInstance(null);
		const content = [createTooltipContent(), createTooltipContent()];
		mockTotalListHeight = 0;

		renderTooltip({ uPlotInstance, content });

		const list = screen.getByTestId('uplot-tooltip-list');
		// Falls back to content length (2 * 38 = 76) + vertical padding (16) = 92px
		expect(list).toHaveStyle({ height: '92px' });
	});
});

describe('Tooltip renderTooltipFooter', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockUseIsDarkMode.mockReturnValue(false);
	});

	it('does not render footer content when renderTooltipFooter is not provided', () => {
		renderTooltip();

		expect(screen.queryByTestId('custom-tooltip-footer')).not.toBeInTheDocument();
	});

	it('renders content returned by renderTooltipFooter', () => {
		const renderTooltipFooter = jest.fn((): JSX.Element => (
			<div data-testid="custom-tooltip-footer">Footer</div>
		));

		renderTooltip({ renderTooltipFooter });

		expect(screen.getByTestId('custom-tooltip-footer')).toBeInTheDocument();
	});

	it('calls renderTooltipFooter with isPinned=false when tooltip is not pinned', () => {
		const renderTooltipFooter = jest.fn(() => null);

		renderTooltip({ renderTooltipFooter, isPinned: false });

		expect(renderTooltipFooter).toHaveBeenCalledWith(
			expect.objectContaining({ isPinned: false }),
		);
	});

	it('calls renderTooltipFooter with isPinned=true when tooltip is pinned', () => {
		const renderTooltipFooter = jest.fn(() => null);

		renderTooltip({ renderTooltipFooter, isPinned: true });

		expect(renderTooltipFooter).toHaveBeenCalledWith(
			expect.objectContaining({ isPinned: true }),
		);
	});

	it('calls renderTooltipFooter with the dismiss callback', () => {
		const dismiss = jest.fn();
		const renderTooltipFooter = jest.fn(() => null);

		renderTooltip({ renderTooltipFooter, dismiss });

		expect(renderTooltipFooter).toHaveBeenCalledWith(
			expect.objectContaining({ dismiss }),
		);
	});

	it('footer content reflects pinned state via renderTooltipFooter args', () => {
		const renderTooltipFooter = jest.fn(
			({ isPinned }: IRenderTooltipFooterArgs): JSX.Element => (
				<div data-testid="footer-state">{isPinned ? 'Pinned' : 'Not pinned'}</div>
			),
		);

		renderTooltip({ renderTooltipFooter, isPinned: true });

		expect(screen.getByTestId('footer-state')).toHaveTextContent('Pinned');
	});

	it('dismiss is callable when invoked from renderTooltipFooter', async () => {
		const dismiss = jest.fn();
		const renderTooltipFooter = jest.fn(
			({ dismiss: onDismiss }: IRenderTooltipFooterArgs): JSX.Element => (
				<button data-testid="dismiss-btn" onClick={onDismiss}>
					Dismiss
				</button>
			),
		);

		renderTooltip({ renderTooltipFooter, isPinned: true, dismiss });

		const user = userEvent.setup();
		await user.click(screen.getByTestId('dismiss-btn'));

		expect(dismiss).toHaveBeenCalledTimes(1);
	});
});

describe('Tooltip header status pill', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockUseIsDarkMode.mockReturnValue(false);
	});

	it('shows Pinned status when pinned and header is visible', () => {
		const uPlotInstance = createUPlotInstance(0);

		renderTooltip({ uPlotInstance, isPinned: true });

		expect(screen.getByText('Pinned')).toBeInTheDocument();
	});

	it('does not render status pill when showTooltipHeader is false', () => {
		const uPlotInstance = createUPlotInstance(0);

		renderTooltip({ uPlotInstance, showTooltipHeader: false, isPinned: false });

		expect(screen.queryByTestId('uplot-tooltip-status')).not.toBeInTheDocument();
	});
});
