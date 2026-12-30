import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryParams } from 'constants/query';
import { mockAppLocation } from 'tests/router-mocks';
import { GlobalReducer } from 'types/reducer/globalTime';

import CustomTimePicker from '../CustomTimePicker';

const MS_PER_MIN = 60 * 1000;
const NOW_MS = 1705312800000;

const mockDispatch = jest.fn();
const mockSafeNavigate = jest.fn();

interface MockAppState {
	globalTime: Pick<GlobalReducer, 'minTime' | 'maxTime'>;
}

jest.mock('react-redux', () => ({
	useDispatch: (): jest.Mock => mockDispatch,
	useSelector: (selector: (state: MockAppState) => unknown): unknown => {
		const mockState: MockAppState = {
			globalTime: {
				minTime: (NOW_MS - 15 * MS_PER_MIN) * 1e6,
				maxTime: NOW_MS * 1e6,
			},
		};
		return selector(mockState);
	},
}));

jest.mock('hooks/useSafeNavigate', () => ({
	useSafeNavigate: (): { safeNavigate: jest.Mock } => ({
		safeNavigate: mockSafeNavigate,
	}),
}));

jest.mock('providers/Timezone', () => ({
	useTimezone: (): { timezone: { value: string; offset: string } } => ({
		timezone: { value: 'UTC', offset: 'UTC' },
	}),
}));

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const defaultProps = {
	onSelect: jest.fn(),
	onError: jest.fn(),
	selectedValue: '15m',
	selectedTime: '15m',
	onValidCustomDateChange: jest.fn(),
	open: false,
	setOpen: jest.fn(),
	items: [
		{ value: '15m', label: 'Last 15 minutes' },
		{ value: '1h', label: 'Last 1 hour' },
	],
	minTime: (now - 15 * 60 * 1000) * 1e6,
	maxTime: now * 1e6,
};

describe('CustomTimePicker - zoom out button', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(Date, 'now').mockReturnValue(NOW_MS);
		mockAppLocation({ pathname: '/logs-explorer' });
		window.history.replaceState(
			null,
			'',
			'/logs-explorer?startTime=1&endTime=2&activeLogId=a',
		);
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('should render zoom out button when showLiveLogs is false', () => {
		render(<CustomTimePicker {...defaultProps} showLiveLogs={false} />);

		expect(screen.getByTestId('zoom-out-btn')).toBeInTheDocument();
	});

	it('should not render zoom out button when showLiveLogs is true', () => {
		render(<CustomTimePicker {...defaultProps} showLiveLogs={true} />);

		expect(screen.queryByTestId('zoom-out-btn')).not.toBeInTheDocument();
	});

	it('should not render zoom out button when isModalTimeSelection is true', () => {
		render(
			<CustomTimePicker
				{...defaultProps}
				showLiveLogs={false}
				isModalTimeSelection={true}
			/>,
		);

		expect(screen.queryByTestId('zoom-out-btn')).not.toBeInTheDocument();
	});

	it('should call handleZoomOut when zoom out button is clicked', async () => {
		render(<CustomTimePicker {...defaultProps} showLiveLogs={false} />);

		const zoomOutBtn = screen.getByTestId('zoom-out-btn');
		await userEvent.click(zoomOutBtn);

		expect(mockDispatch).toHaveBeenCalled();
		expect(mockSafeNavigate).toHaveBeenCalledTimes(1);
	});

	it('should use real ladder logic: 15m range zooms to 45m preset and updates URL', async () => {
		render(<CustomTimePicker {...defaultProps} showLiveLogs={false} />);

		await userEvent.click(screen.getByTestId('zoom-out-btn'));

		// The time range and the open log are gone.
		expect(mockSafeNavigate).toHaveBeenCalledWith(
			`/logs-explorer?${QueryParams.relativeTime}=45m`,
		);
	});

	it('should disable zoom button when time range is >= 1 month', () => {
		const now = Date.now();
		render(
			<CustomTimePicker
				{...defaultProps}
				minTime={(now - 31 * MS_PER_DAY) * 1e6}
				maxTime={now * 1e6}
				showLiveLogs={false}
			/>,
		);

		const zoomOutBtn = screen.getByTestId('zoom-out-btn');
		expect(zoomOutBtn).toHaveAttribute('aria-disabled', 'true');
	});
});
