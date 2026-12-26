import { createDatePicker } from '@signozhq/ui/date-picker';
import dayjs, { type Dayjs } from 'dayjs';

/**
 * A `Dayjs` date picker that shows a value's own wall clock, whatever timezone it
 * is in. A picked value is in the browser's timezone, with the picked wall clock.
 */
const WallClockDatePicker = createDatePicker<Dayjs>({
	toDate: (value) =>
		new Date(
			value.year(),
			value.month(),
			value.date(),
			value.hour(),
			value.minute(),
			value.second(),
		),
	fromDate: (date) => dayjs(date),
});

export default WallClockDatePicker;
