import dayjs from 'dayjs';

import { getPickerDate, getScheduleTime } from '../PlannedDowntimeutils';

describe('getScheduleTime', () => {
	it.each([
		['Asia/Kolkata', '2027-03-14T03:00:00', '2027-03-14T03:00:00+05:30'],
		['UTC', '2027-03-14T03:00:00', '2027-03-14T03:00:00Z'],
		['America/New_York', '2027-03-14T03:00:00', '2027-03-14T03:00:00-04:00'],
		['America/New_York', '2027-11-07T05:00:00', '2027-11-07T05:00:00-05:00'],
	])(
		'reads the picked clock time in %s at %s',
		(timezone, wallClock, expected) => {
			expect(getScheduleTime(dayjs(wallClock), timezone)).toBe(expected);
		},
	);

	it('moves an hour that clocks skip forward', () => {
		expect(
			getScheduleTime(dayjs('2027-03-14T02:30:00'), 'America/New_York'),
		).toBe('2027-03-14T03:30:00-04:00');
	});

	it('takes the first pass of an hour that clocks repeat', () => {
		expect(
			getScheduleTime(dayjs('2027-11-07T01:30:00'), 'America/New_York'),
		).toBe('2027-11-07T01:30:00-04:00');
	});

	it('keeps a saved time that the picker still shows', () => {
		const savedTime = '2027-11-07T01:30:00-05:00';
		const picked = getPickerDate(savedTime, 'America/New_York');

		expect(getScheduleTime(picked, 'America/New_York', savedTime)).toBe(
			savedTime,
		);
	});
});
