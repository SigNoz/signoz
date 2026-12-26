import { UseMutateAsyncFunction } from 'react-query';
import type { NotificationInstance } from 'antd/es/notification/interface';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import type {
	DeleteDowntimeScheduleByIDPathParameters,
	RenderErrorResponseDTO,
	AlertmanagertypesPlannedMaintenanceDTO,
	AlertmanagertypesScheduleDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import { AxiosError } from 'axios';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs, { Dayjs } from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { isEmpty } from 'lodash-es';

import type { DowntimeAlertOption } from './types';
import APIError from 'types/api/error';

dayjs.extend(utc);

type DateTimeString = string | null | undefined;

const WALL_CLOCK_FORMAT = 'YYYY-MM-DDTHH:mm:ss';

/**
 * The wall clock in `timezone` at `moment`, held as a UTC date. Read through Intl:
 * dayjs's `tz()` can be an hour off near a clock change of the browser's own timezone.
 */
const getWallClock = (moment: Dayjs, timezone: string): Dayjs =>
	// The Swedish locale prints an ISO 8601 date and time.
	dayjs.utc(moment.toDate().toLocaleString('sv-SE', { timeZone: timezone }));

/** `savedTime` as the date picker shows it: the wall clock in `timezone`, as a local date. */
export const getPickerDate = (savedTime: string, timezone: string): Dayjs =>
	dayjs(getWallClock(dayjs(savedTime), timezone).format(WALL_CLOCK_FORMAT));

/**
 * RFC 3339 time at which clocks in `timezone` show the wall clock of `date`. A saved
 * time that already shows it is returned as is, so an unchanged field never moves.
 */
export const getScheduleTime = (
	date: Dayjs,
	timezone: string,
	savedTime?: string,
): string => {
	if (savedTime && getPickerDate(savedTime, timezone).isSame(date, 'second')) {
		return savedTime;
	}

	const wallClock = dayjs.utc(date.format(WALL_CLOCK_FORMAT));
	const getOffset = (moment: Dayjs): number =>
		getWallClock(moment, timezone).diff(moment, 'minute');
	const isShownAt = (moment: Dayjs): boolean =>
		getWallClock(moment, timezone).isSame(wallClock);

	// Clocks can change on this day. The offset from before the change gives the first
	// pass of an hour that clocks repeat, and moves an hour that they skip forward.
	const before = wallClock.subtract(
		getOffset(wallClock.subtract(1, 'day')),
		'minute',
	);
	const after = wallClock.subtract(getOffset(wallClock.add(1, 'day')), 'minute');
	const moment = !isShownAt(before) && isShownAt(after) ? after : before;

	return getWallClock(moment, timezone)
		.utcOffset(getOffset(moment), true)
		.format();
};

export const getDuration = (
	startTime: DateTimeString,
	endTime: DateTimeString,
): string => {
	if (!startTime || !endTime) {
		return 'N/A';
	}

	const start = dayjs(startTime);
	const end = dayjs(endTime);
	const durationMs = end.diff(start);

	const minutes = Math.floor(durationMs / (1000 * 60));
	const hours = Math.floor(durationMs / (1000 * 60 * 60));

	if (minutes < 60) {
		return `${minutes} min`;
	}
	return `${hours} hours`;
};

export const formatDateTime = (
	dateTimeString?: string | Dayjs | null,
	timezone?: string,
): string => {
	if (!dateTimeString) {
		return 'N/A';
	}

	const dt = dayjs(dateTimeString);

	return (timezone ? getWallClock(dt, timezone) : dt).format(
		DATE_TIME_FORMATS.MONTH_DATETIME,
	);
};

/**
 * With `shouldKeepUnknownIds`, an id the options lack stays selected under its own
 * id, so a form opened without the rule list saves the rules it was given. A
 * loaded list lacking an id means the rule is gone, so it is dropped.
 */
export const getAlertOptionsFromIds = (
	alertIds: string[],
	alertOptions: DowntimeAlertOption[],
	shouldKeepUnknownIds = false,
): DowntimeAlertOption[] => {
	const known = alertOptions.filter(
		(alert) =>
			alert !== undefined &&
			alert.value &&
			alertIds?.includes(alert.value as string),
	);
	if (!shouldKeepUnknownIds) {
		return known;
	}

	const knownIds = new Set(known.map((alert) => alert.value));
	return [
		...known,
		...alertIds
			.filter((id) => !knownIds.has(id))
			.map((id) => ({ label: id, value: id })),
	];
};

export const defaultInitialValues: Partial<AlertmanagertypesPlannedMaintenanceDTO> =
	{
		name: '',
		description: '',
		schedule: {
			timezone: '',
			endTime: undefined,
			recurrence: undefined,
			startTime: '',
		},
		alertIds: [],
		createdAt: undefined,
		createdBy: undefined,
	};

type DeleteDowntimeScheduleProps = {
	deleteDowntimeScheduleAsync: UseMutateAsyncFunction<
		void,
		ErrorType<RenderErrorResponseDTO>,
		{ pathParams: DeleteDowntimeScheduleByIDPathParameters }
	>;
	notifications: NotificationInstance;
	showErrorModal: (error: APIError) => void;
	refetchAllSchedules: VoidFunction;
	deleteId?: string;
	hideDeleteDowntimeScheduleModal: () => void;
	clearSearch: () => void;
};

export const deleteDowntimeHandler = ({
	deleteDowntimeScheduleAsync,
	refetchAllSchedules,
	deleteId,
	hideDeleteDowntimeScheduleModal,
	clearSearch,
	notifications,
	showErrorModal,
}: DeleteDowntimeScheduleProps): void => {
	if (!deleteId) {
		console.error('Unable to delete, please provide correct deleteId');
		notifications.error({ message: 'Something went wrong' });
	} else {
		void deleteDowntimeScheduleAsync(
			{ pathParams: { id: String(deleteId) } },
			{
				onSuccess: () => {
					hideDeleteDowntimeScheduleModal();
					clearSearch();
					notifications.success({
						message: 'Downtime schedule Deleted Successfully',
					});
					refetchAllSchedules();
				},
				onError: (err) => {
					showErrorModal(
						convertToApiError(err as AxiosError<RenderErrorResponseDTO>) as APIError,
					);
				},
			},
		);
	}
};

export const recurrenceOptions = {
	doesNotRepeat: {
		label: 'Does not repeat',
		value: 'does-not-repeat',
	},
	daily: { label: 'Daily', value: 'daily' },
	weekly: { label: 'Weekly', value: 'weekly' },
	monthly: { label: 'Monthly', value: 'monthly' },
};

export const recurrenceWeeklyOptions = {
	monday: { label: 'Monday', value: 'monday' },
	tuesday: { label: 'Tuesday', value: 'tuesday' },
	wednesday: { label: 'Wednesday', value: 'wednesday' },
	thursday: { label: 'Thursday', value: 'thursday' },
	friday: { label: 'Friday', value: 'friday' },
	saturday: { label: 'Saturday', value: 'saturday' },
	sunday: { label: 'Sunday', value: 'sunday' },
};
interface DurationInfo {
	value: number;
	unit: string;
}

export function getDurationInfo(
	durationString: string | undefined | null,
): DurationInfo | null {
	if (!durationString) {
		return null;
	}

	// Regular expressions to extract hours, minutes
	const hoursRegex = /(\d+)h/;
	const minutesRegex = /(\d+)m/;

	// Extract hours, minutes from the duration string
	const hoursMatch = durationString.match(hoursRegex);
	const minutesMatch = durationString.match(minutesRegex);

	// Convert extracted values to integers, defaulting to 0 if not found
	const hours = hoursMatch ? parseInt(hoursMatch[1], 10) : 0;
	const minutes = minutesMatch ? parseInt(minutesMatch[1], 10) : 0;

	// If there are no minutes and only hours, return the hours
	if (hours > 0 && minutes === 0) {
		return { value: hours, unit: 'h' };
	}

	// Otherwise, calculate the total duration in minutes
	const totalMinutes = hours * 60 + minutes;
	return { value: totalMinutes, unit: 'm' };
}

export interface Option {
	label: string;
	value: string;
}

export const recurrenceOptionWithSubmenu: Option[] = [
	recurrenceOptions.doesNotRepeat,
	recurrenceOptions.daily,
	recurrenceOptions.weekly,
	recurrenceOptions.monthly,
];

export const isScheduleRecurring = (
	schedule?: AlertmanagertypesPlannedMaintenanceDTO['schedule'] | null,
): boolean => (schedule ? !isEmpty(schedule?.recurrence) : false);

const REPEAT_TYPE_LABEL: Record<string, string> = {
	daily: 'Daily',
	weekly: 'Weekly',
	monthly: 'Monthly',
};

export const formatRepeats = (
	schedule: AlertmanagertypesScheduleDTO,
): string => {
	const recurrence = schedule.recurrence;
	if (!recurrence) {
		return 'Does not repeat';
	}

	const label =
		REPEAT_TYPE_LABEL[recurrence.repeatType] ?? recurrence.repeatType;
	const days = recurrence.repeatOn?.length
		? ` on ${recurrence.repeatOn
				.map((day) => day.charAt(0).toUpperCase() + day.slice(1, 3))
				.join(', ')}`
		: '';
	const duration = recurrence.duration ? ` · ${recurrence.duration}` : '';
	return `${label}${days}${duration}`;
};

export const formatWindow = (
	schedule: AlertmanagertypesScheduleDTO,
): string => {
	if (!schedule.startTime) {
		return '-';
	}
	const start = formatDateTime(schedule.startTime, schedule.timezone);
	const timezone = schedule.timezone ? ` (${schedule.timezone})` : '';
	if (!schedule.endTime) {
		return `From ${start}${timezone}`;
	}
	return `${start} ⎯ ${formatDateTime(schedule.endTime, schedule.timezone)}${timezone}`;
};

export const formatScheduleDuration = (
	schedule: AlertmanagertypesScheduleDTO,
): string =>
	schedule.recurrence?.duration ||
	getDuration(schedule.startTime, schedule.endTime);
