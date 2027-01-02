import removeLocalStorageKey from 'api/browser/localstorage/remove';
import { DATE_FORMAT_STYLE } from 'constants/dateTimeFormats';
import { LOCALSTORAGE } from 'constants/localStorage';
import { useDateFormatStore } from 'hooks/useTimezoneFormatter/useDateFormatStore';
import { useTimezone } from 'providers/Timezone';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import DateFormatPreference from '../DateFormatPreference';

function TimestampProbe(): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	return (
		<span data-testid="timestamp">
			{formatTimezoneAdjustedTimestamp('2026-12-16T12:00:00Z', 'DD/MM/YYYY')}
		</span>
	);
}

describe('DateFormatPreference', () => {
	beforeEach(() => {
		useDateFormatStore.setState({ dateFormatStyle: DATE_FORMAT_STYLE.DEFAULT });
	});

	afterEach(() => {
		removeLocalStorageKey(LOCALSTORAGE.PREFERRED_DATE_FORMAT);
	});

	it('shows the default option until a format is picked', () => {
		render(<DateFormatPreference />);

		expect(screen.getByTestId('date-format-select')).toHaveTextContent('Default');
	});

	it('applies the picked format to timestamps', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<>
				<DateFormatPreference />
				<TimestampProbe />
			</>,
		);
		expect(screen.getByTestId('timestamp')).toHaveTextContent('16/12/2026');

		await user.click(screen.getByTestId('date-format-select'));
		await user.click(await screen.findByTestId('date-format-select-item-iso'));

		expect(screen.getByTestId('timestamp')).toHaveTextContent('2026-12-16');
		expect(screen.getByTestId('date-format-select')).toHaveTextContent(
			'ISO (YYYY-MM-DD)',
		);
	});
});
