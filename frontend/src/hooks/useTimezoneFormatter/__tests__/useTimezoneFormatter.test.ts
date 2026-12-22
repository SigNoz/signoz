import { UTC_TIMEZONE } from 'components/CustomTimePicker/timezoneUtils';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { renderHook } from 'tests/test-utils';

import useTimezoneFormatter from '../useTimezoneFormatter';

const TIMESTAMP = '2026-12-16T09:14:54.123Z';

describe('useTimezoneFormatter', () => {
	it('formats the same timestamp in each requested format', () => {
		const { result } = renderHook(() =>
			useTimezoneFormatter({ userTimezone: UTC_TIMEZONE }),
		);
		const format = result.current.formatTimezoneAdjustedTimestamp;

		expect(format(TIMESTAMP, DATE_TIME_FORMATS.ISO_DATETIME_MS)).toBe(
			'2026-12-16 09:14:54.123',
		);
		expect(format(TIMESTAMP, DATE_TIME_FORMATS.DASH_DATETIME)).toBe(
			'Dec 16, 2026 ⎯ 09:14:54',
		);
	});

	it('keeps milliseconds after the timestamp was shown in the default format', () => {
		const { result } = renderHook(() =>
			useTimezoneFormatter({ userTimezone: UTC_TIMEZONE }),
		);
		const format = result.current.formatTimezoneAdjustedTimestamp;

		expect(format(TIMESTAMP)).toBe('2026-12-16 09:14:54');
		expect(format(TIMESTAMP, DATE_TIME_FORMATS.ISO_DATETIME_MS)).toBe(
			'2026-12-16 09:14:54.123',
		);
	});
});
