import { createDatePicker } from '@signozhq/ui/date-picker';
import dayjs, { type Dayjs } from 'dayjs';

/** `@signozhq/ui` DatePicker whose value, `onChange` and `disabledDate` work on `Dayjs`. */
const DayjsDatePicker = createDatePicker<Dayjs>({
	toDate: (value) => value.toDate(),
	fromDate: (date) => dayjs(date),
});

export default DayjsDatePicker;
