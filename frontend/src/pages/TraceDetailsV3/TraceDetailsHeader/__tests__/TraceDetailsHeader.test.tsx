import { getYAxisFormattedValue } from 'lib/visualization/format/valueFormat';
import logEvent from 'api/common/logEvent';
import type { SpantypesGettableTraceSummaryDTO } from 'api/generated/services/sigNoz.schemas';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import ROUTES from 'constants/routes';
import {
	fireEvent,
	render,
	screen,
	userEvent,
	NO_DELAY_USER_EVENT,
} from 'tests/test-utils';

import { TraceDetailsTab } from '../../constants';
import { TraceDetailEvents } from '../../events';
import TraceDetailsHeader from '../TraceDetailsHeader';
import { useTraceSummary } from '../useTraceSummary';

jest.mock('api/common/logEvent');

jest.mock('../useTraceSummary', () => ({
	useTraceSummary: jest.fn(() => ({
		data: undefined,
		isLoading: false,
		isNotFound: false,
	})),
}));

const mockBack = jest.fn();
const mockNavigate = jest.fn();
const mockHasInAppHistory = jest.fn();

jest.mock('lib/router/navigation', () => ({
	...jest.requireActual('lib/router/navigation'),
	back: (): void => mockBack(),
	navigate: (path: string): void => mockNavigate(path),
	hasInAppHistory: (): boolean => mockHasInAppHistory(),
}));

jest.mock('lib/router/useAppParams', () => ({
	useAppParams: (): { id: string } => ({ id: 'trace-123' }),
}));

jest.mock(
	'../../TraceWaterfall/TraceWaterfallStates/Success/Filters/Filters',
	() => ({
		__esModule: true,
		default: (): JSX.Element => <div data-testid="filters-stub" />,
	}),
);

jest.mock('../../SpanDetailsPanel/AnalyticsPanel/AnalyticsPanel', () => ({
	__esModule: true,
	default: ({ isOpen }: { isOpen: boolean }): JSX.Element => (
		<div data-testid="analytics-panel" data-open={isOpen ? 'true' : 'false'} />
	),
}));

jest.mock('components/FieldsSelector', () => ({
	__esModule: true,
	default: ({ isOpen }: { isOpen: boolean }): JSX.Element => (
		<div data-testid="fields-selector" data-open={isOpen ? 'true' : 'false'} />
	),
}));

const baseProps = {
	onFilteredSpansChange: jest.fn(),
	showTraceDetailsHeaderOptions: false,
};

const SUMMARY = {
	startTimestampMillis: 1_700_000_000_000,
	endTimestampMillis: 1_700_000_120_000,
	rootServiceName: 'frontend',
	rootServiceEntryPoint: 'GET /checkout',
	rootSpanStatusCode: '200',
	hasMissingSpans: false,
	totalSpansCount: 3,
	totalErrorSpansCount: 0,
};

describe('TraceDetailsHeader – back button', () => {
	beforeEach(() => {
		mockBack.mockClear();
		mockNavigate.mockClear();
		mockHasInAppHistory.mockReset();
	});

	it('goes back when there is in-app SPA history', () => {
		mockHasInAppHistory.mockReturnValue(true);
		render(<TraceDetailsHeader {...baseProps} />);

		fireEvent.click(screen.getByRole('button', { name: /back/i }));

		expect(mockBack).toHaveBeenCalledTimes(1);
		expect(mockNavigate).not.toHaveBeenCalled();
	});

	it('pushes to the traces explorer route when there is no in-app SPA history', () => {
		mockHasInAppHistory.mockReturnValue(false);
		render(<TraceDetailsHeader {...baseProps} />);

		fireEvent.click(screen.getByRole('button', { name: /back/i }));

		expect(mockNavigate).toHaveBeenCalledTimes(1);
		expect(mockNavigate).toHaveBeenCalledWith(ROUTES.TRACES_EXPLORER);
		expect(mockBack).not.toHaveBeenCalled();
	});

	it('pushes to the AI observability explorer when opened directly on another tab', async () => {
		mockHasInAppHistory.mockReturnValue(false);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<NuqsTestingAdapter searchParams="?tab=thread">
				<TraceDetailsHeader {...baseProps} />
			</NuqsTestingAdapter>,
		);

		await user.click(screen.getByRole('button', { name: /back/i }));

		expect(mockNavigate).toHaveBeenCalledTimes(1);
		expect(mockNavigate).toHaveBeenCalledWith(ROUTES.AI_OBSERVABILITY_EXPLORER);
		expect(mockBack).not.toHaveBeenCalled();
	});
});

describe('TraceDetailsHeader – action cluster', () => {
	beforeEach(() => {
		jest
			.mocked(useTraceSummary)
			.mockReturnValue({ data: SUMMARY, isLoading: false, isNotFound: false });
	});

	afterEach(() => {
		jest
			.mocked(useTraceSummary)
			.mockReturnValue({ data: undefined, isLoading: false, isNotFound: false });
	});

	it('does not render the action buttons until the summary loads', () => {
		jest
			.mocked(useTraceSummary)
			.mockReturnValue({ data: undefined, isLoading: true, isNotFound: false });
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(
			screen.queryByRole('button', { name: /^analytics$/i }),
		).not.toBeInTheDocument();
	});

	it('does not render the action buttons while data is still loading', () => {
		render(
			<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions={false} />,
		);

		expect(
			screen.queryByRole('button', { name: /^analytics$/i }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: /trace options/i }),
		).not.toBeInTheDocument();
	});

	it('renders Analytics and Settings action buttons once data is loaded', () => {
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(
			screen.getByRole('button', { name: /^analytics$/i }),
		).toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: /trace options/i }),
		).toBeInTheDocument();
	});

	it('toggles the AnalyticsPanel open state when the Analytics button is clicked', () => {
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		const panel = screen.getByTestId('analytics-panel');
		expect(panel).toHaveAttribute('data-open', 'false');

		const analyticsBtn = screen.getByRole('button', { name: /^analytics$/i });

		fireEvent.click(analyticsBtn);
		expect(panel).toHaveAttribute('data-open', 'true');

		fireEvent.click(analyticsBtn);
		expect(panel).toHaveAttribute('data-open', 'false');
	});
});

describe('TraceDetailsHeader – trace metadata row', () => {
	// useTraceSummary is mocked, so no API call is made.
	const traceMetadata = {
		startTimestampMillis: 1_700_000_000_000,
		endTimestampMillis: 1_700_000_120_000, // +120000ms = 2 min
		rootServiceName: 'inventory-frontend',
		rootServiceEntryPoint: 'large-trace-root',
		rootSpanStatusCode: '404',
		hasMissingSpans: false,
		totalSpansCount: 42,
		totalErrorSpansCount: 0,
		ai: {
			llmCallCount: 2,
			toolCallCount: 1,
			tokens: {
				input: 12040,
				output: 3110,
				cacheRead: 0,
				cacheWrite: 0,
				reasoning: 0,
			},
			totalCost: 0.0421,
		},
	};

	const mockSummary = (data?: SpantypesGettableTraceSummaryDTO): void => {
		jest
			.mocked(useTraceSummary)
			.mockReturnValue({ data, isLoading: false, isNotFound: false });
	};

	afterEach(() => {
		mockSummary(undefined);
	});

	it('renders the metadata (service, entry point, duration, status) when provided', () => {
		mockSummary(traceMetadata);
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(screen.getByText(/inventory-frontend/)).toBeInTheDocument();
		expect(screen.getByText('large-trace-root')).toBeInTheDocument();
		expect(screen.getByText('404')).toBeInTheDocument();
		// Duration goes through the shared formatter (e.g. "2 min").
		const duration = getYAxisFormattedValue(
			`${traceMetadata.endTimestampMillis - traceMetadata.startTimestampMillis}`,
			'ms',
		);
		expect(screen.getByText(duration)).toBeInTheDocument();
	});

	it('renders AI tokens and cost when the summary has them', () => {
		mockSummary(traceMetadata);
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(screen.getByText('Tokens: 12,040 → 3,110')).toBeInTheDocument();
		expect(screen.getByText('Cost — $ 0.0421')).toBeInTheDocument();
	});

	it('omits AI tokens and cost when the summary has no ai field', () => {
		mockSummary({ ...traceMetadata, ai: undefined });
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(screen.queryByText(/^Tokens:/)).not.toBeInTheDocument();
		expect(screen.queryByText(/^Cost —/)).not.toBeInTheDocument();
	});

	it('shows AI tokens when input and output are both zero', () => {
		mockSummary({
			...traceMetadata,
			ai: {
				...traceMetadata.ai,
				tokens: { ...traceMetadata.ai.tokens, input: 0, output: 0 },
			},
		} as SpantypesGettableTraceSummaryDTO);
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(screen.getByText('Tokens: 0 → 0')).toBeInTheDocument();
		expect(screen.getByText('Cost — $ 0.0421')).toBeInTheDocument();
	});

	it('shows zero for a missing input', () => {
		mockSummary({
			...traceMetadata,
			ai: {
				...traceMetadata.ai,
				tokens: { ...traceMetadata.ai.tokens, input: undefined },
			},
		} as unknown as SpantypesGettableTraceSummaryDTO);
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(screen.getByText('Tokens: 0 → 3,110')).toBeInTheDocument();
	});

	it('shows zero AI tokens when input and output are both missing', () => {
		mockSummary({
			...traceMetadata,
			ai: {
				...traceMetadata.ai,
				tokens: {
					...traceMetadata.ai.tokens,
					input: undefined,
					output: undefined,
				},
			},
		} as unknown as SpantypesGettableTraceSummaryDTO);
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(screen.getByText('Tokens: 0 → 0')).toBeInTheDocument();
	});

	it('omits the cost when the summary sends null', () => {
		mockSummary({
			...traceMetadata,
			ai: { ...traceMetadata.ai, totalCost: null },
		} as unknown as SpantypesGettableTraceSummaryDTO);
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(screen.getByText('Tokens: 12,040 → 3,110')).toBeInTheDocument();
		expect(screen.queryByText(/^Cost —/)).not.toBeInTheDocument();
	});

	it('is shown by default and can be hidden / shown again via the Trace options menu', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		mockSummary(traceMetadata);
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		// Visible by default (showTraceDetails defaults to true).
		expect(screen.getByText(/inventory-frontend/)).toBeInTheDocument();

		// Hide it.
		await user.click(screen.getByRole('button', { name: /trace options/i }));
		await user.click(
			await screen.findByRole('menuitem', { name: /hide trace details/i }),
		);
		expect(screen.queryByText(/inventory-frontend/)).not.toBeInTheDocument();

		// Show it again.
		await user.click(screen.getByRole('button', { name: /trace options/i }));
		await user.click(
			await screen.findByRole('menuitem', { name: /show trace details/i }),
		);
		expect(screen.getByText(/inventory-frontend/)).toBeInTheDocument();
	});

	it('shows skeletons instead of the metadata when the summary is absent', () => {
		render(<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />);

		expect(screen.queryByText(/inventory-frontend/)).not.toBeInTheDocument();
		expect(screen.getAllByTestId('trace-details-skeleton')).toHaveLength(3);
	});
});

const metadataText = /Missing Span/;

describe('TraceDetailsHeader – tabs', () => {
	beforeEach(() => {
		jest.mocked(useTraceSummary).mockReturnValue({
			data: {
				...SUMMARY,
				rootServiceEntryPoint: 'Missing Span',
				hasMissingSpans: true,
			},
			isLoading: false,
			isNotFound: false,
		});
	});

	afterEach(() => {
		jest
			.mocked(useTraceSummary)
			.mockReturnValue({ data: undefined, isLoading: false, isNotFound: false });
	});

	// In-memory URL state, so a tab switch can't leak into the next test.
	const renderHeader = (): void => {
		render(
			<NuqsTestingAdapter hasMemory>
				<TraceDetailsHeader {...baseProps} showTraceDetailsHeaderOptions />
			</NuqsTestingAdapter>,
		);
	};

	it('shows the Overview-only sections on the Overview tab', () => {
		renderHeader();

		expect(screen.getByTestId('filters-stub')).toBeInTheDocument();
		expect(screen.getByTestId('trace-analytics-button')).toBeInTheDocument();
		expect(screen.getByTestId('trace-options-button')).toBeInTheDocument();
		expect(screen.getByTestId('missing-spans-banner')).toBeInTheDocument();
	});

	it('keeps only the metadata row on the Thread tab', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderHeader();

		await user.click(screen.getByTestId('trace-details-tab-thread'));

		expect(screen.queryByTestId('filters-stub')).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('trace-analytics-button'),
		).not.toBeInTheDocument();
		expect(screen.queryByTestId('trace-options-button')).not.toBeInTheDocument();
		expect(screen.queryByTestId('missing-spans-banner')).not.toBeInTheDocument();
		expect(screen.getByText(metadataText)).toBeInTheDocument();
	});

	it('shows the metadata row on the Thread tab even when hidden on Overview', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderHeader();

		await user.click(screen.getByTestId('trace-options-button'));
		await user.click(await screen.findByTestId('toggle-trace-details'));
		expect(screen.queryByText(metadataText)).not.toBeInTheDocument();

		await user.click(screen.getByTestId('trace-details-tab-thread'));

		expect(screen.getByText(metadataText)).toBeInTheDocument();
	});

	it('shows the AI dot on the Thread tab only when the summary has an AI block', () => {
		renderHeader();
		expect(
			screen.queryByTestId('trace-details-tab-thread-ai-dot'),
		).not.toBeInTheDocument();

		jest.mocked(useTraceSummary).mockReturnValue({
			data: {
				...SUMMARY,
				ai: {
					llmCallCount: 1,
					toolCallCount: 0,
					tokens: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, reasoning: 0 },
				},
			},
			isLoading: false,
			isNotFound: false,
		});
		renderHeader();
		expect(
			screen.getByTestId('trace-details-tab-thread-ai-dot'),
		).toBeInTheDocument();
	});

	it('clears the filter result when switching to the Thread tab', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderHeader();
		baseProps.onFilteredSpansChange.mockClear();

		await user.click(screen.getByTestId('trace-details-tab-thread'));

		expect(baseProps.onFilteredSpansChange).toHaveBeenCalledWith([], false);
	});

	it('closes the Analytics panel when switching to the Thread tab', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderHeader();

		await user.click(screen.getByTestId('trace-analytics-button'));
		expect(screen.getByTestId('analytics-panel')).toHaveAttribute(
			'data-open',
			'true',
		);

		await user.click(screen.getByTestId('trace-details-tab-thread'));

		expect(screen.getByTestId('analytics-panel')).toHaveAttribute(
			'data-open',
			'false',
		);
	});

	it('logs the tab change with the previous and next tab', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderHeader();
		jest.mocked(logEvent).mockClear();

		await user.click(screen.getByTestId('trace-details-tab-overview'));
		expect(logEvent).not.toHaveBeenCalled();

		await user.click(screen.getByTestId('trace-details-tab-thread'));

		expect(logEvent).toHaveBeenCalledTimes(1);
		expect(logEvent).toHaveBeenCalledWith(TraceDetailEvents.DetailsTabChanged, {
			view: 'v3',
			traceId: 'trace-123',
			from: TraceDetailsTab.Overview,
			to: TraceDetailsTab.Thread,
		});
	});
});
