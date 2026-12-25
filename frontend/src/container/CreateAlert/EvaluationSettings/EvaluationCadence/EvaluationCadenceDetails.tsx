import { useEffect, useMemo, useState } from 'react';
import { Input } from '@signozhq/ui/input';
import { Button } from '@signozhq/ui/button';
import {
	Combobox,
	ComboboxItemKind,
	type ComboboxItemType,
} from '@signozhq/ui/combobox';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Typography } from '@signozhq/ui/typography';
import DayjsDatePicker from 'components/DayjsDatePicker/DayjsDatePicker';
import TimezoneSelect from 'container/CreateAlert/components/TimezoneSelect/TimezoneSelect';
import { useCreateAlertState } from 'container/CreateAlert/context';
import { AdvancedOptionsState } from 'container/CreateAlert/context/types';
import dayjs from 'dayjs';
import { Code, PencilLine } from '@signozhq/icons';

import {
	EVALUATION_CADENCE_REPEAT_EVERY_MONTH_OPTIONS,
	EVALUATION_CADENCE_REPEAT_EVERY_OPTIONS,
	EVALUATION_CADENCE_REPEAT_EVERY_WEEK_OPTIONS,
} from '../constants';
import TimeInput from '../TimeInput';
import { IEvaluationCadenceDetailsProps } from '../types';
import {
	buildAlertScheduleFromCustomSchedule,
	buildAlertScheduleFromRRule,
	isValidRRule,
} from '../utils';
import { ScheduleList } from './EvaluationCadencePreview';

const toItems = (
	options: { label: string; value: string }[],
): ComboboxItemType[] =>
	options.map((option) => ({ ...option, type: ComboboxItemKind.Item }));

const REPEAT_EVERY_ITEMS = toItems(EVALUATION_CADENCE_REPEAT_EVERY_OPTIONS);
const WEEK_DAY_ITEMS = toItems(EVALUATION_CADENCE_REPEAT_EVERY_WEEK_OPTIONS);
const MONTH_DAY_ITEMS = toItems(EVALUATION_CADENCE_REPEAT_EVERY_MONTH_OPTIONS);

const TABS = [
	{
		label: 'Editor',
		prefix: <PencilLine size={14} />,
		value: 'editor',
	},
	{
		label: 'RRule',
		prefix: <Code size={14} />,
		value: 'rrule',
	},
];

function EvaluationCadenceDetails({
	setIsOpen,
	setIsCustomScheduleButtonVisible,
}: IEvaluationCadenceDetailsProps): JSX.Element {
	const { advancedOptions, setAdvancedOptions } = useCreateAlertState();
	const [evaluationCadence, setEvaluationCadence] = useState<
		AdvancedOptionsState['evaluationCadence']
	>({
		...advancedOptions.evaluationCadence,
		mode: 'custom',
		custom: {
			...advancedOptions.evaluationCadence.custom,
			startAt: dayjs().format('HH:mm:ss'),
		},
		rrule: {
			...advancedOptions.evaluationCadence.rrule,
			startAt: dayjs().format('HH:mm:ss'),
		},
	});

	const [activeTab, setActiveTab] = useState<'editor' | 'rrule'>(() =>
		evaluationCadence.mode === 'custom' ? 'editor' : 'rrule',
	);

	const occurenceItems =
		evaluationCadence.custom.repeatEvery === 'week'
			? WEEK_DAY_ITEMS
			: MONTH_DAY_ITEMS;

	useEffect(() => {
		if (!evaluationCadence.custom.occurence.length) {
			const today = new Date();
			const dayOfWeek = today.getDay();
			const dayOfMonth = today.getDate();

			const occurence =
				evaluationCadence.custom.repeatEvery === 'week'
					? EVALUATION_CADENCE_REPEAT_EVERY_WEEK_OPTIONS[dayOfWeek].value
					: dayOfMonth.toString();

			setEvaluationCadence({
				...evaluationCadence,
				custom: {
					...evaluationCadence.custom,
					occurence: [occurence],
				},
			});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [evaluationCadence.custom.repeatEvery]);

	const EditorView = (
		<div className="editor-view" data-testid="editor-view">
			<div className="select-group">
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					REPEAT EVERY
				</Typography>
				<Combobox
					nullable
					items={REPEAT_EVERY_ITEMS}
					value={evaluationCadence.custom.repeatEvery || null}
					onChange={(value): void => {
						if (!value) {
							return;
						}
						setEvaluationCadence({
							...evaluationCadence,
							custom: {
								...evaluationCadence.custom,
								repeatEvery: value,
								occurence: [],
							},
						});
					}}
					aria-label="Repeat every"
					placeholder="Select repeat every"
					searchInputProps={{ placeholder: 'Search intervals' }}
				/>
			</div>
			{evaluationCadence.custom.repeatEvery !== 'day' && (
				<div className="select-group">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						ON DAY(S)
					</Typography>
					<Combobox
						multiple
						nullable
						items={occurenceItems}
						value={evaluationCadence.custom.occurence || null}
						onChange={(value): void =>
							setEvaluationCadence({
								...evaluationCadence,
								custom: {
									...evaluationCadence.custom,
									occurence: value,
								},
							})
						}
						aria-label="On day(s)"
						placeholder="Select day(s)"
						searchInputProps={{ placeholder: 'Search days' }}
					/>
				</div>
			)}
			<div className="select-group">
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					AT
				</Typography>
				<TimeInput
					value={evaluationCadence.custom.startAt}
					onChange={(value): void =>
						setEvaluationCadence({
							...evaluationCadence,
							custom: {
								...evaluationCadence.custom,
								startAt: value,
							},
						})
					}
				/>
			</div>
			<div className="select-group">
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					TIMEZONE
				</Typography>
				<TimezoneSelect
					value={evaluationCadence.custom.timezone}
					onChange={(value): void =>
						setEvaluationCadence({
							...evaluationCadence,
							custom: {
								...evaluationCadence.custom,
								timezone: value,
							},
						})
					}
				/>
			</div>
		</div>
	);

	const RRuleView = (
		<div className="rrule-view" data-testid="rrule-view">
			<div className="select-group">
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					STARTING ON
				</Typography>
				<DayjsDatePicker
					nullable
					aria-label="Starting on"
					value={evaluationCadence.rrule.date}
					onChange={(value): void =>
						setEvaluationCadence({
							...evaluationCadence,
							rrule: {
								...evaluationCadence.rrule,
								date: value,
							},
						})
					}
					placeholder="Select date"
				/>
			</div>
			<div className="select-group">
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					AT
				</Typography>
				<TimeInput
					value={evaluationCadence.rrule.startAt}
					onChange={(value): void =>
						setEvaluationCadence({
							...evaluationCadence,
							rrule: {
								...evaluationCadence.rrule,
								startAt: value,
							},
						})
					}
				/>
			</div>
			<Input.TextArea
				enterKeyHint="enter"
				value={evaluationCadence.rrule.rrule}
				rows={9}
				placeholder="Enter RRule"
				onChange={(value): void =>
					setEvaluationCadence({
						...evaluationCadence,
						rrule: {
							...evaluationCadence.rrule,
							rrule: value.target.value,
						},
					})
				}
			/>
		</div>
	);

	const handleDiscard = (): void => {
		setIsOpen(false);
		setIsCustomScheduleButtonVisible(true);
	};

	const handleSaveCustomSchedule = (): void => {
		setAdvancedOptions({
			type: 'SET_EVALUATION_CADENCE',
			payload: {
				...advancedOptions.evaluationCadence,
				custom: evaluationCadence.custom,
				rrule: evaluationCadence.rrule,
			},
		});
		setAdvancedOptions({
			type: 'SET_EVALUATION_CADENCE_MODE',
			payload: evaluationCadence.mode,
		});
		setIsOpen(false);
	};

	const disableSaveButton = useMemo(() => {
		if (activeTab === 'editor') {
			if (evaluationCadence.custom.repeatEvery === 'day') {
				return (
					!evaluationCadence.custom.repeatEvery ||
					!evaluationCadence.custom.startAt ||
					!evaluationCadence.custom.timezone
				);
			}
			return (
				!evaluationCadence.custom.repeatEvery ||
				!evaluationCadence.custom.occurence.length ||
				!evaluationCadence.custom.startAt ||
				!evaluationCadence.custom.timezone
			);
		}
		return (
			!evaluationCadence.rrule.rrule ||
			!evaluationCadence.rrule.date ||
			!evaluationCadence.rrule.startAt ||
			!isValidRRule(evaluationCadence.rrule.rrule)
		);
	}, [evaluationCadence, activeTab]);

	const schedule = useMemo(() => {
		if (activeTab === 'rrule') {
			return buildAlertScheduleFromRRule(
				evaluationCadence.rrule.rrule,
				evaluationCadence.rrule.date,
				evaluationCadence.rrule.startAt,
				15,
			);
		}
		return buildAlertScheduleFromCustomSchedule(
			evaluationCadence.custom.repeatEvery,
			evaluationCadence.custom.occurence,
			evaluationCadence.custom.startAt,
			15,
		);
	}, [evaluationCadence, activeTab]);

	const handleChangeTab = (tab: 'editor' | 'rrule'): void => {
		setActiveTab(tab);
		const mode = tab === 'editor' ? 'custom' : 'rrule';
		setEvaluationCadence({
			...evaluationCadence,
			mode,
		});
	};

	return (
		<div className="evaluation-cadence-details">
			<Typography
				variant="paragraph"
				size="base"
				weight="medium"
				color="main"
				as="span"
				display="inline-block"
				paddingTop={8}
				paddingLeft={8}
				textOverflow="wrap"
			>
				Add Custom Schedule
			</Typography>
			<div className="evaluation-cadence-details-content">
				<div className="evaluation-cadence-details-content-row">
					<ToggleGroup
						type="single"
						variant="outlined"
						color="secondary"
						size="md"
						aria-label="Schedule mode"
						value={activeTab}
						onChange={(value): void =>
							handleChangeTab(value === 'editor' ? 'editor' : 'rrule')
						}
						items={TABS}
					/>
					{activeTab === 'editor' && EditorView}
					{activeTab === 'rrule' && RRuleView}
					<div className="buttons-row">
						<Button
							variant="outlined"
							color="secondary"
							size="md"
							onClick={handleDiscard}
						>
							Discard
						</Button>
						<Button
							variant="solid"
							color="primary"
							size="md"
							onClick={handleSaveCustomSchedule}
							disabled={disableSaveButton}
							disabledTooltip={undefined}
						>
							Save Custom Schedule
						</Button>
					</div>
				</div>
				<div className="evaluation-cadence-details-content-row">
					<ScheduleList
						schedule={schedule}
						currentTimezone={evaluationCadence.custom.timezone}
					/>
				</div>
			</div>
		</div>
	);
}

export default EvaluationCadenceDetails;
