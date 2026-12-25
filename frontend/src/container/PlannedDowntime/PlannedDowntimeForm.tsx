import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Check } from '@signozhq/icons';
import { Combobox, ComboboxItemKind } from '@signozhq/ui/combobox';
import { Dialog } from '@signozhq/ui/dialog';
import { Field } from '@signozhq/ui/field';
import { Form } from '@signozhq/ui/form';
import { InputField } from '@signozhq/ui/input';
import { RadioGroup } from '@signozhq/ui/radio-group';
import { SelectField, SelectItemKind } from '@signozhq/ui/select';
import { Spinner } from '@signozhq/ui/spinner';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import {
	createDowntimeSchedule,
	updateDowntimeScheduleByID,
} from 'api/generated/services/downtimeschedules';
import {
	type AlertmanagertypesPlannedMaintenanceDTO,
	type AlertmanagertypesPostablePlannedMaintenanceDTO,
	type AlertmanagertypesRecurrenceDTO,
	AlertmanagertypesRepeatOnDTO,
	AlertmanagertypesRepeatTypeDTO,
	type RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import { AxiosError } from 'axios';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import advancedFormat from 'dayjs/plugin/advancedFormat';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { useNotifications } from 'hooks/useNotifications';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import AuthZSelect from 'lib/authz/components/AuthZSelect/AuthZSelect';
import { defaultTo } from 'lodash-es';
import { useErrorModal } from 'providers/ErrorModalProvider';
import APIError from 'types/api/error';
import { ALL_TIME_ZONES } from 'utils/timeZoneUtil';

import 'dayjs/locale/en';

import { AlertRuleTags } from './AlertRuleTags';
import styles from './PlannedDowntimeForm.module.scss';
import {
	getAlertOptionsFromIds,
	getDurationInfo,
	isScheduleRecurring,
	recurrenceOptions,
	recurrenceOptionWithSubmenu,
	recurrenceWeeklyOptions,
} from './PlannedDowntimeutils';
import type { DowntimeAlertOption } from './types';
import { usePlannedDowntimeFormPermissions } from './usePlannedDowntimeFormPermissions';
import WallClockDatePicker from './WallClockDatePicker';

dayjs.locale('en');
dayjs.extend(advancedFormat);
dayjs.extend(utc);
dayjs.extend(timezone);

const TIME_FORMAT = DATE_TIME_FORMATS.TIME;
const DATE_FORMAT = DATE_TIME_FORMATS.ORDINAL_DATE;
const ORDINAL_FORMAT = DATE_TIME_FORMATS.ORDINAL_ONLY;
const DATETIME_FORMAT = DATE_TIME_FORMATS.ORDINAL_DATETIME;

const FORM_ID = 'planned-downtime-form';

const TZ_ITEMS = ALL_TIME_ZONES.map((timezone: string) => ({
	type: ComboboxItemKind.Item,
	label: timezone,
	value: timezone,
}));

const REPEAT_TYPE_ITEMS = recurrenceOptionWithSubmenu.map((option) => ({
	...option,
	type: SelectItemKind.Item,
}));

const REPEAT_ON_ITEMS = Object.values(recurrenceWeeklyOptions).map(
	(option) => ({ ...option, type: SelectItemKind.Item }),
);

const DURATION_UNIT_ITEMS = [
	{ type: SelectItemKind.Item, value: 'm', label: 'Mins' },
	{ type: SelectItemKind.Item, value: 'h', label: 'Hours' },
];

type AlertRuleScope = 'all' | 'specific';

interface PlannedDowntimeFormData {
	name: string;
	startTime: dayjs.Dayjs | null;
	endTime: dayjs.Dayjs | null;
	repeatType: string;
	repeatOn: string[];
	duration: string;
	durationUnit: string;
	alertRuleScope: AlertRuleScope;
	alertRules: DowntimeAlertOption[];
	timezone: string;
	scope: string;
}

const isRepeatType = (value: string): value is AlertmanagertypesRepeatTypeDTO =>
	Object.values<string>(AlertmanagertypesRepeatTypeDTO).includes(value);

const isRepeatOn = (value: string): value is AlertmanagertypesRepeatOnDTO =>
	Object.values<string>(AlertmanagertypesRepeatOnDTO).includes(value);

const getRecurrence = (
	values: PlannedDowntimeFormData,
): AlertmanagertypesRecurrenceDTO | undefined =>
	isRepeatType(values.repeatType)
		? {
				duration: `${values.duration}${values.durationUnit}`,
				repeatOn:
					values.repeatType === AlertmanagertypesRepeatTypeDTO.weekly
						? values.repeatOn.filter(isRepeatOn)
						: undefined,
				repeatType: values.repeatType,
			}
		: undefined;

interface PlannedDowntimeFormProps {
	initialValues: Partial<AlertmanagertypesPlannedMaintenanceDTO>;
	alertOptions: DowntimeAlertOption[];
	isError: boolean;
	isLoading: boolean;
	isOpen: boolean;
	setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
	refetchAllSchedules: () => void;
	isEditMode: boolean;
}

export function PlannedDowntimeForm(
	props: PlannedDowntimeFormProps,
): JSX.Element {
	const {
		initialValues,
		alertOptions,
		isError,
		isLoading,
		isOpen,
		setIsOpen,
		refetchAllSchedules,
		isEditMode,
	} = props;

	const [saveLoading, setSaveLoading] = useState(false);
	const [hasEdited, setHasEdited] = useState(false);

	const { notifications } = useNotifications();
	const { showErrorModal } = useErrorModal();

	const initialAlertRules = useMemo(
		() =>
			getAlertOptionsFromIds(initialValues.alertIds || [], alertOptions, isError),
		[initialValues.alertIds, alertOptions, isError],
	);

	const defaultValues = useMemo((): PlannedDowntimeFormData => {
		const { schedule } = initialValues;
		const duration = getDurationInfo(schedule?.recurrence?.duration);

		return {
			name: defaultTo(initialValues.name, ''),
			alertRuleScope:
				isEditMode && (initialValues.alertIds || []).length === 0
					? 'all'
					: 'specific',
			alertRules: [],
			startTime: schedule?.startTime
				? dayjs(schedule.startTime).tz(schedule.timezone)
				: null,
			endTime: schedule?.endTime
				? dayjs(schedule.endTime).tz(schedule.timezone)
				: null,
			repeatType:
				(isScheduleRecurring(schedule) && schedule?.recurrence?.repeatType) ||
				recurrenceOptions.doesNotRepeat.value,
			repeatOn: schedule?.recurrence?.repeatOn ?? [],
			duration: String(duration?.value ?? ''),
			durationUnit: duration?.unit || 'm',
			timezone: schedule?.timezone ?? '',
			scope: initialValues.scope || '',
		};
	}, [initialValues, isEditMode]);

	const {
		control,
		register,
		handleSubmit,
		getValues,
		setValue,
		clearErrors,
		watch,
		formState: { errors },
	} = useForm<PlannedDowntimeFormData>({ mode: 'onChange', defaultValues });

	const {
		alertRuleScope,
		alertRules: selectedRules,
		startTime,
		endTime,
		repeatType,
		repeatOn,
	} = watch();
	const isRecurring = repeatType !== recurrenceOptions.doesNotRepeat.value;
	const isWeekly = repeatType === recurrenceOptions.weekly.value;

	const {
		isReadOnly,
		readOnlyReason,
		saveChecks,
		ruleOptions,
		getRuleLockReason,
		ruleListDenial,
		onPickerVisibleChange,
	} = usePlannedDowntimeFormPermissions({
		initialValues,
		isEditMode,
		alertOptions,
		isAllRules: alertRuleScope === 'all',
		selectedRules,
	});

	useEffect(() => {
		setValue('alertRules', initialAlertRules);
	}, [setValue, initialAlertRules]);

	// A picked time and a changed timezone both keep the wall clock on screen.
	const alignTimesToTimezone = useCallback((): void => {
		const { timezone } = getValues();
		if (!timezone) {
			return;
		}
		(['startTime', 'endTime'] as const).forEach((name) => {
			const time = getValues(name);
			const aligned = time?.tz(timezone, true);
			if (aligned && aligned.format() !== time?.format()) {
				setValue(name, aligned);
				clearErrors(name);
			}
		});
	}, [getValues, setValue, clearErrors]);

	useEffect(() => {
		const subscription = watch((_values, { type }) => {
			if (type === 'change') {
				setHasEdited(true);
				alignTimesToTimezone();
			}
		});
		return (): void => subscription.unsubscribe();
	}, [watch, alignTimesToTimezone]);

	const saveHandler = useCallback(
		async (values: PlannedDowntimeFormData): Promise<void> => {
			const { startTime, timezone } = values;
			if (!startTime || !timezone) {
				// unreachable: required fields should always be present on submitting.
				return;
			}
			const data: AlertmanagertypesPostablePlannedMaintenanceDTO = {
				alertIds:
					values.alertRuleScope === 'all'
						? []
						: values.alertRules
								.map((alert) => alert.value)
								.filter((value) => value !== undefined && value !== null)
								.map(String),
				name: values.name,
				scope: values.scope,
				schedule: {
					startTime: startTime.format(),
					endTime: values.endTime?.format(),
					timezone,
					recurrence: getRecurrence(values),
				},
			};

			setSaveLoading(true);
			try {
				if (isEditMode && initialValues.id) {
					await updateDowntimeScheduleByID({ id: initialValues.id }, data);
				} else {
					await createDowntimeSchedule(data);
				}
				setIsOpen(false);
				notifications.success({
					message: 'Success',
					description: isEditMode
						? 'Schedule updated successfully'
						: 'Schedule created successfully',
				});
				refetchAllSchedules();
			} catch (e: unknown) {
				showErrorModal(
					convertToApiError(e as AxiosError<RenderErrorResponseDTO>) as APIError,
				);
			}
			setSaveLoading(false);
		},
		[
			initialValues.id,
			isEditMode,
			notifications,
			refetchAllSchedules,
			setIsOpen,
			showErrorModal,
		],
	);

	const toRules = (ids: string[]): DowntimeAlertOption[] => {
		const known = new Map(
			[...alertOptions, ...selectedRules].map((option) => [
				String(option.value),
				option,
			]),
		);
		return ids.map((id) => known.get(id) ?? { label: id, value: id });
	};

	const handleClose = (removedTag: DowntimeAlertOption['value']): void => {
		if (!removedTag) {
			return;
		}
		setValue(
			'alertRules',
			selectedRules.filter((tag) => tag.value !== removedTag),
		);
	};

	const startTimeText = useMemo((): string | undefined => {
		if (!hasEdited || !startTime) {
			return undefined;
		}

		const formattedStartTime = startTime.format(TIME_FORMAT);
		const formattedStartDate = startTime.format(DATE_FORMAT);
		const ordinalFormat = startTime.format(ORDINAL_FORMAT);

		const formattedDaysOfWeek = repeatOn.join(', ');
		switch (repeatType) {
			case 'daily':
				return `Scheduled from ${formattedStartDate}, daily starting at ${formattedStartTime}.`;
			case 'monthly':
				return `Scheduled from ${formattedStartDate}, monthly on the ${ordinalFormat} starting at ${formattedStartTime}.`;
			case 'weekly':
				return `Scheduled from ${formattedStartDate}, weekly ${
					formattedDaysOfWeek ? `on [${formattedDaysOfWeek}]` : ''
				} starting at ${formattedStartTime}`;
			default:
				return `Scheduled for ${formattedStartDate} starting at ${formattedStartTime}.`;
		}
	}, [hasEdited, startTime, repeatOn, repeatType]);

	const endTimeText = useMemo((): string | undefined => {
		if (!hasEdited || !endTime) {
			return undefined;
		}

		const formattedEndTime = endTime.format(TIME_FORMAT);
		const formattedEndDate = endTime.format(DATE_FORMAT);
		return `Scheduled to end maintenance on ${formattedEndDate} at ${formattedEndTime}.`;
	}, [hasEdited, endTime]);

	return (
		<Dialog
			title={isEditMode ? 'Edit planned downtime' : 'New planned downtime'}
			open={isOpen}
			onClose={(): void => setIsOpen(false)}
			testId="planned-downtime-form"
			footerSuffix={
				<AuthZButton
					checks={saveChecks}
					size="md"
					variant="solid"
					color="primary"
					type="submit"
					form={FORM_ID}
					loading={saveLoading || isLoading}
					prefix={<Check size={16} />}
					testId="downtime-save"
				>
					{isEditMode ? 'Update downtime schedule' : 'Add downtime schedule'}
				</AuthZButton>
			}
		>
			<Form id={FORM_ID} onSubmit={handleSubmit(saveHandler)} autoComplete="off">
				<InputField
					{...register('name', { required: 'Please enter Name' })}
					label="Name"
					required
					error={errors.name?.message}
					placeholder="e.g. Upgrade downtime"
					disabled={isReadOnly}
					disabledTooltip={readOnlyReason}
					testId="downtime-name"
				/>
				<Controller
					control={control}
					name="startTime"
					rules={{ required: 'Please enter Starts from' }}
					render={({ field, fieldState }): JSX.Element => (
						<Field
							label="Starts from"
							required
							error={fieldState.error?.message}
							description={startTimeText}
						>
							<WallClockDatePicker
								{...field}
								nullable
								allowClear
								showTime
								placeholder="Select date"
								formatValue={(value): string => value.format(DATETIME_FORMAT)}
								disabled={isReadOnly}
								disabledTooltip={readOnlyReason}
								testId="downtime-start-time"
							/>
						</Field>
					)}
				/>
				<Controller
					control={control}
					name="repeatType"
					rules={{ required: 'Please enter Repeats every' }}
					render={({ field, fieldState }): JSX.Element => (
						<SelectField
							{...field}
							label="Repeats every"
							required
							error={fieldState.error?.message}
							placeholder="Select option..."
							items={REPEAT_TYPE_ITEMS}
							disabled={isReadOnly}
							disabledTooltip={readOnlyReason}
							testId="downtime-repeat-type"
						/>
					)}
				/>
				{isWeekly && (
					<Controller
						control={control}
						name="repeatOn"
						rules={{ required: 'Please enter Weekly occurernce' }}
						render={({ field, fieldState }): JSX.Element => (
							<SelectField
								{...field}
								multiple
								label="Weekly occurernce"
								required
								error={fieldState.error?.message}
								placeholder="Select option..."
								items={REPEAT_ON_ITEMS}
								disabled={isReadOnly}
								disabledTooltip={readOnlyReason}
								testId="downtime-repeat-on"
							/>
						)}
					/>
				)}
				{isRecurring && (
					<div className={styles.durationRow}>
						<div className={styles.duration}>
							<InputField
								{...register('duration', {
									required: 'Please enter Duration',
									validate: (value) =>
										(Number.isInteger(Number(value)) && Number(value) >= 1) ||
										'Duration must be a whole number of at least 1',
								})}
								label="Duration"
								required
								error={errors.duration?.message}
								type="number"
								placeholder="Enter duration"
								min={1}
								onWheel={(e): void => e.currentTarget.blur()}
								disabled={isReadOnly}
								disabledTooltip={readOnlyReason}
								testId="downtime-duration"
							/>
						</div>
						<Controller
							control={control}
							name="durationUnit"
							render={({ field }): JSX.Element => (
								<SelectField
									{...field}
									label="Unit"
									placeholder="Unit"
									items={DURATION_UNIT_ITEMS}
									disabled={isReadOnly}
									disabledTooltip={readOnlyReason}
									width={100}
									testId="downtime-duration-unit"
								/>
							)}
						/>
					</div>
				)}
				<Controller
					control={control}
					name="timezone"
					rules={{ required: 'Please enter Timezone' }}
					render={({ field, fieldState }): JSX.Element => (
						<Field label="Timezone" required error={fieldState.error?.message}>
							<Combobox
								ref={field.ref}
								onBlur={field.onBlur}
								nullable
								value={field.value || null}
								onChange={(value: string | null): void => field.onChange(value ?? '')}
								items={TZ_ITEMS}
								virtualized
								placeholder="Select timezone"
								searchInputProps={{ placeholder: 'Search timezones' }}
								disabled={isReadOnly}
								disabledTooltip={readOnlyReason}
								testId="downtime-timezone"
							/>
						</Field>
					)}
				/>
				<Controller
					control={control}
					name="endTime"
					rules={{ required: isRecurring ? false : 'Please enter Ends on' }}
					render={({ field, fieldState }): JSX.Element => (
						<Field
							label="Ends on"
							required={!isRecurring}
							error={fieldState.error?.message}
							description={endTimeText}
						>
							<WallClockDatePicker
								{...field}
								nullable
								allowClear
								showTime
								placeholder="Select date"
								formatValue={(value): string => value.format(DATETIME_FORMAT)}
								disabled={isReadOnly}
								disabledTooltip={readOnlyReason}
								testId="downtime-end-time"
							/>
						</Field>
					)}
				/>
				<Field.Group
					label="Silence Alerts"
					error={
						alertRuleScope === 'specific' ? errors.alertRules?.message : undefined
					}
				>
					<Controller
						control={control}
						name="alertRuleScope"
						render={({ field }): JSX.Element => (
							<RadioGroup
								color="primary"
								value={field.value}
								onChange={field.onChange}
								testId="planned-downtime-alert-scope"
								readOnly={isReadOnly}
								readOnlyTooltip={readOnlyReason}
								items={[
									{ value: 'all', label: 'All alert rules' },
									{ value: 'specific', label: 'Specific alert rules' },
								]}
							/>
						)}
					/>
					{alertRuleScope === 'specific' && (
						<>
							<AlertRuleTags
								closable={!isReadOnly}
								selectedTags={selectedRules}
								handleClose={handleClose}
								getLockReason={getRuleLockReason}
							/>
							<Controller
								control={control}
								name="alertRules"
								rules={{
									validate: (value) =>
										value.length > 0 ||
										'Select at least one alert rule, or choose "All alert rules" to silence everything.',
								}}
								render={({ field }): JSX.Element => (
									<AuthZSelect
										aria-label="Alert rules"
										placeholder="Search for alert rules or groups..."
										value={field.value.map((rule) => String(rule.value))}
										status={isError ? 'error' : undefined}
										loading={isLoading}
										disabled={isReadOnly}
										tagRender={(): JSX.Element => <></>}
										onChange={(ids): void => field.onChange(toRules(ids))}
										options={ruleOptions}
										data-testid="downtime-alert-rules"
										onDropdownVisibleChange={onPickerVisibleChange}
										notFoundContent={
											ruleListDenial ? (
												<span data-testid="downtime-rules-denied">{ruleListDenial}</span>
											) : isLoading ? (
												<span>
													<Spinner size={14} /> Loading...
												</span>
											) : (
												<span>No alert available.</span>
											)
										}
									/>
								)}
							/>
						</>
					)}
				</Field.Group>
				<Controller
					control={control}
					name="scope"
					render={({ field }): JSX.Element => (
						<InputField.TextArea
							enterKeyHint="enter"
							{...field}
							label="Scope"
							description={
								<>
									Scope the planned downtime by alert labels.{' '}
									<a
										href="https://signoz.io/docs/alerts-management/planned-maintenance/#scoping-with-label-expressions"
										target="_blank"
										rel="noopener noreferrer"
									>
										Learn more
									</a>
								</>
							}
							placeholder='e.g. env = "prod" AND region = "us-east-1"'
							rows={2}
							disabled={isReadOnly}
							disabledTooltip={readOnlyReason}
							testId="downtime-scope"
						/>
					)}
				/>
			</Form>
		</Dialog>
	);
}
