import { LOCALSTORAGE } from 'constants/localStorage';
import { DURATION_HEATMAP_ID } from 'container/TracesExplorer/DurationHeatmap/constants';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import ListView from './index';

// Helper to create error response
const createErrorResponse = (
	status: number,
	code: string,
	message: string,
): {
	httpStatusCode: number;
	error: {
		code: string;
		message: string;
		url: string;
		errors: unknown[];
	};
} => ({
	httpStatusCode: status,
	error: {
		code,
		message,
		url: '',
		errors: [],
	},
});

// Helper to create MSW error handler
const createErrorHandler = (
	status: number,
	code: string,
	message: string,
): ReturnType<typeof rest.post> =>
	rest.post(/query-range/, (_req, res, ctx) =>
		res(ctx.status(status), ctx.json(createErrorResponse(status, code, message))),
	);

// Helper to render with required props
const renderListView = (
	props: Record<string, unknown> = {},
): ReturnType<typeof render> => {
	const setWarning = jest.fn();
	const setIsLoadingQueries = jest.fn();
	return render(
		<ListView
			isFilterApplied={false}
			setWarning={setWarning}
			setIsLoadingQueries={setIsLoadingQueries}
			{...props}
		/>,
		undefined,
		{ initialRoute: '/traces-explorer' },
	);
};

// Helper to verify all controls are visible
const verifyControlsVisibility = (): void => {
	// Order by controls
	expect(screen.getByText(/Order by/i)).toBeInTheDocument();

	// Options menu (settings button) - check for translation key or actual text
	expect(screen.getByTestId('periscope-btn-options-traces')).toBeInTheDocument();
};

describe('Traces ListView - Error and Empty States', () => {
	afterEach(() => {
		jest.clearAllMocks();
	});

	describe('Empty State', () => {
		it('shows all controls and empty state when filters are applied but no results', async () => {
			// MSW default returns empty result
			renderListView({ isFilterApplied: true });

			// All controls should be visible
			verifyControlsVisibility();

			// Empty state with filter message should be visible
			await waitFor(() => {
				expect(screen.getByText(/This query had no results/i)).toBeInTheDocument();
			});
		});
	});

	describe('Error States', () => {
		it('shows all controls when API returns 400 error', async () => {
			server.use(createErrorHandler(400, 'BadRequestError', 'Bad Request'));

			renderListView();

			// All controls should be visible even when there's an error
			verifyControlsVisibility();

			// Wait for the component to render
			await waitFor(() => {
				expect(screen.getByText(/Order by/i)).toBeInTheDocument();
			});
		});

		it('shows all controls when API returns 500 error', async () => {
			server.use(
				createErrorHandler(500, 'InternalServerError', 'Internal Server Error'),
			);

			renderListView();

			// All controls should be visible even when there's an error
			verifyControlsVisibility();

			// Wait for the component to render
			await waitFor(() => {
				expect(screen.getByText(/Order by/i)).toBeInTheDocument();
			});
		});

		it('shows all controls when API returns network error', async () => {
			server.use(
				rest.post(/query-range/, (_req, res) =>
					res.networkError('Failed to connect'),
				),
			);

			renderListView();

			// All controls should be visible even when there's an error
			verifyControlsVisibility();

			// Wait for the component to render
			await waitFor(() => {
				expect(screen.getByText(/Order by/i)).toBeInTheDocument();
			});
		});
	});

	describe('Controls Functionality', () => {
		it('allows interaction with controls in error state', async () => {
			server.use(createErrorHandler(400, 'BadRequestError', 'Bad Request'));

			renderListView();

			// Wait for component to render
			await waitFor(() => {
				expect(screen.getByText(/Order by/i)).toBeInTheDocument();
			});

			// Order by controls should be interactive
			expect(screen.getAllByRole('combobox').length).toBeGreaterThanOrEqual(1);

			// Options menu should be clickable
			await userEvent.click(screen.getByTestId('periscope-btn-options-traces'));
			await expect(screen.findByText('Edit columns')).resolves.toBeInTheDocument();
		});

		it('allows interaction with controls in empty state', async () => {
			renderListView();

			// Wait for empty state
			await waitFor(() => {
				expect(screen.getByText(/No traces yet/i)).toBeInTheDocument();
			});

			// All controls should be interactive
			expect(screen.getAllByRole('combobox').length).toBeGreaterThanOrEqual(1);

			// Options menu should be clickable
			await userEvent.click(screen.getByTestId('periscope-btn-options-traces'));
			await expect(screen.findByText('Edit columns')).resolves.toBeInTheDocument();
		});
	});
});

describe('Traces ListView - Duration heatmap', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('is off by default', () => {
		renderListView();

		expect(screen.queryByTestId(DURATION_HEATMAP_ID)).not.toBeInTheDocument();
	});

	it('turns on and remembers it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderListView();

		await user.click(screen.getByTestId('traces-duration-heatmap-toggle'));

		await expect(
			screen.findByTestId(DURATION_HEATMAP_ID),
		).resolves.toBeInTheDocument();
		expect(localStorage.getItem(LOCALSTORAGE.SHOW_TRACES_DURATION_HEATMAP)).toBe(
			'true',
		);
	});

	it('turns off and remembers it', async () => {
		localStorage.setItem(LOCALSTORAGE.SHOW_TRACES_DURATION_HEATMAP, 'true');
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderListView();
		await screen.findByTestId(DURATION_HEATMAP_ID);

		await user.click(screen.getByTestId('traces-duration-heatmap-toggle'));

		expect(screen.queryByTestId(DURATION_HEATMAP_ID)).not.toBeInTheDocument();
		expect(localStorage.getItem(LOCALSTORAGE.SHOW_TRACES_DURATION_HEATMAP)).toBe(
			'false',
		);
	});

	it('opens on when it was left on', async () => {
		localStorage.setItem(LOCALSTORAGE.SHOW_TRACES_DURATION_HEATMAP, 'true');
		renderListView();

		await expect(
			screen.findByTestId(DURATION_HEATMAP_ID),
		).resolves.toBeInTheDocument();
	});
});
