import {
	type AlertmanagertypesPlannedMaintenanceDTO,
	AlertmanagertypesRepeatOnDTO,
	AlertmanagertypesRepeatTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	createDowntimeSchedule,
	updateDowntimeScheduleByID,
} from 'api/generated/services/downtimeschedules';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import {
	fireEvent,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import { PlannedDowntimeForm } from '../PlannedDowntimeForm';
import { createMockDowntime } from './testUtils';

jest.mock('api/generated/services/downtimeschedules', () => ({
	createDowntimeSchedule: jest.fn(),
	updateDowntimeScheduleByID: jest.fn(),
}));

const ID = 'd1';
/** A field repeats its error in a live region for screen readers. */
const VISIBLE_MESSAGE = { selector: ':not([aria-live])' };
const ALERT_OPTIONS = [
	{ label: 'High CPU', value: 'rule-1' },
	{ label: 'Disk full', value: 'rule-2' },
];

function FormHarness({
	initialValues,
	isEditMode = true,
}: {
	initialValues: Partial<AlertmanagertypesPlannedMaintenanceDTO>;
	isEditMode?: boolean;
}): JSX.Element {
	return (
		<PlannedDowntimeForm
			initialValues={initialValues}
			alertOptions={ALERT_OPTIONS}
			isError={false}
			isLoading={false}
			isOpen
			setIsOpen={jest.fn()}
			refetchAllSchedules={jest.fn()}
			isEditMode={isEditMode}
		/>
	);
}

type User = ReturnType<typeof userEvent.setup>;

const save = async (user: User): Promise<void> => {
	await waitFor(() =>
		expect(screen.getByTestId('downtime-save')).toHaveAttribute(
			'aria-disabled',
			'false',
		),
	);
	await user.click(screen.getByTestId('downtime-save'));
};

const pickTimezone = async (user: User, timezone: string): Promise<void> => {
	await user.click(screen.getByRole('combobox', { name: 'Timezone' }));
	await user.type(
		await screen.findByPlaceholderText('Search timezones'),
		timezone,
	);
	// Base UI prevents the default of `pointerdown`, after which user-event sends no click.
	fireEvent.click(await screen.findByRole('option', { name: timezone }));
};

const oneTime = {
	...createMockDowntime({
		id: ID,
		name: 'Upgrade',
		alertIds: ['rule-1'],
		schedule: {
			timezone: 'America/New_York',
			startTime: '2024-01-01T10:00:00Z',
			endTime: '2024-01-01T12:30:00Z',
		},
	}),
	scope: 'env = "prod"',
};

const weekly = createMockDowntime({
	id: ID,
	name: 'Weekly backup',
	alertIds: [],
	schedule: {
		timezone: 'Asia/Tokyo',
		startTime: '2024-01-01T10:00:00Z',
		recurrence: {
			duration: '1h30m0s',
			repeatType: AlertmanagertypesRepeatTypeDTO.weekly,
			repeatOn: [
				AlertmanagertypesRepeatOnDTO.monday,
				AlertmanagertypesRepeatOnDTO.friday,
			],
		},
	},
});

describe('PlannedDowntimeForm payload', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		server.use(setupAuthzAdmin());
		// The timezone list is virtualized, so jsdom needs a viewport for rows to mount.
		jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
		jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
	});

	afterEach(() => {
		jest.restoreAllMocks();
		server.resetHandlers();
	});

	it('sends a one-time schedule in its own timezone, without a recurrence', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		render(<FormHarness initialValues={oneTime} />);
		await save(user);

		await waitFor(() =>
			expect(jest.mocked(updateDowntimeScheduleByID)).toHaveBeenCalledWith(
				{ id: ID },
				{
					alertIds: ['rule-1'],
					name: 'Upgrade',
					scope: 'env = "prod"',
					schedule: {
						startTime: '2024-01-01T05:00:00-05:00',
						endTime: '2024-01-01T07:30:00-05:00',
						timezone: 'America/New_York',
						recurrence: undefined,
					},
				},
			),
		);
	});

	it('keeps the wall clock when the timezone changes', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		render(<FormHarness initialValues={oneTime} />);
		await pickTimezone(user, 'Asia/Tokyo');

		expect(
			screen.getByText('Scheduled for 1st Jan 2024 starting at 05:00.'),
		).toBeInTheDocument();
		expect(
			screen.getByText('Scheduled to end maintenance on 1st Jan 2024 at 07:30.'),
		).toBeInTheDocument();
		await save(user);

		await waitFor(() =>
			expect(jest.mocked(updateDowntimeScheduleByID)).toHaveBeenCalledWith(
				{ id: ID },
				expect.objectContaining({
					schedule: {
						startTime: '2024-01-01T05:00:00+09:00',
						endTime: '2024-01-01T07:30:00+09:00',
						timezone: 'Asia/Tokyo',
						recurrence: undefined,
					},
				}),
			),
		);
	});

	it('sends a weekly schedule with its days and duration, open-ended', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		render(<FormHarness initialValues={weekly} />);
		await save(user);

		await waitFor(() =>
			expect(jest.mocked(updateDowntimeScheduleByID)).toHaveBeenCalledWith(
				{ id: ID },
				{
					alertIds: [],
					name: 'Weekly backup',
					scope: '',
					schedule: {
						startTime: '2024-01-01T19:00:00+09:00',
						endTime: undefined,
						timezone: 'Asia/Tokyo',
						recurrence: {
							duration: '90m',
							repeatType: 'weekly',
							repeatOn: ['monday', 'friday'],
						},
					},
				},
			),
		);
	});

	it('names every missing field of an empty form and sends nothing', async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		render(<FormHarness initialValues={{ alertIds: [] }} isEditMode={false} />);
		await save(user);

		await expect(
			screen.findByText('Please enter Name', VISIBLE_MESSAGE),
		).resolves.toBeInTheDocument();
		expect(
			screen.getByText('Please enter Starts from', VISIBLE_MESSAGE),
		).toBeInTheDocument();
		expect(
			screen.getByText('Please enter Timezone', VISIBLE_MESSAGE),
		).toBeInTheDocument();
		expect(
			screen.getByText('Please enter Ends on', VISIBLE_MESSAGE),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'Select at least one alert rule, or choose "All alert rules" to silence everything.',
				VISIBLE_MESSAGE,
			),
		).toBeInTheDocument();
		expect(jest.mocked(createDowntimeSchedule)).not.toHaveBeenCalled();
	});

	it.each(['0', '-5', '1.5'])('rejects a duration of %s', async (duration) => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		render(<FormHarness initialValues={weekly} />);
		const input = screen.getByTestId('downtime-duration-field');
		await user.clear(input);
		await user.type(input, duration);
		await save(user);

		await expect(
			screen.findByText(
				'Duration must be a whole number of at least 1',
				VISIBLE_MESSAGE,
			),
		).resolves.toBeInTheDocument();
		expect(jest.mocked(updateDowntimeScheduleByID)).not.toHaveBeenCalled();
	});

	it('drops the missing rules error once all rules are chosen', async () => {
		const message =
			'Select at least one alert rule, or choose "All alert rules" to silence everything.';
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		render(<FormHarness initialValues={{ alertIds: [] }} isEditMode={false} />);
		await save(user);
		await expect(
			screen.findByText(message, VISIBLE_MESSAGE),
		).resolves.toBeInTheDocument();

		await user.click(screen.getByRole('radio', { name: 'All alert rules' }));

		expect(screen.queryByText(message, VISIBLE_MESSAGE)).not.toBeInTheDocument();
	});
});
