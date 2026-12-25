import { useMemo } from 'react';
import { Dialog } from '@signozhq/ui/dialog';
import { Typography } from '@signozhq/ui/typography';
import { Calendar, Info } from '@signozhq/icons';

import { useCreateAlertState } from '../../context';
import { TIMEZONE_DATA } from '../constants';
import { IEvaluationCadencePreviewProps, IScheduleListProps } from '../types';
import {
	buildAlertScheduleFromCustomSchedule,
	buildAlertScheduleFromRRule,
} from '../utils';

export function ScheduleList({
	schedule,
	currentTimezone,
}: IScheduleListProps): JSX.Element {
	if (schedule && schedule.length > 0) {
		return (
			<div className="schedule-preview" data-testid="schedule-preview">
				<div className="schedule-preview-header">
					<Calendar size={16} />
					<span className="schedule-preview-title">
						<Typography
							variant="paragraph"
							size="base"
							weight="medium"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							Schedule Preview
						</Typography>
					</span>
				</div>
				<div className="schedule-preview-list">
					{schedule.map((date) => (
						<div key={date.toISOString()} className="schedule-preview-item">
							<div className="schedule-preview-timeline">
								<div className="schedule-preview-timeline-line" />
							</div>
							<div className="schedule-preview-content">
								<div className="schedule-preview-date">
									{date.toLocaleDateString('en-US', {
										weekday: 'short',
										month: 'short',
										day: 'numeric',
									})}
									,{' '}
									{date.toLocaleTimeString('en-US', {
										hour12: false,
										hour: '2-digit',
										minute: '2-digit',
										second: '2-digit',
									})}
								</div>
								<div className="schedule-preview-separator" />
								<div className="schedule-preview-timezone">
									{
										TIMEZONE_DATA.find((timezone) => timezone.value === currentTimezone)
											?.label
									}
								</div>
							</div>
						</div>
					))}
				</div>
			</div>
		);
	}

	return (
		<div className="no-schedule" data-testid="no-schedule">
			<Info size={32} />
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				Please fill the relevant information to generate a schedule
			</Typography>
		</div>
	);
}

function EvaluationCadencePreview({
	isOpen,
	setIsOpen,
}: IEvaluationCadencePreviewProps): JSX.Element {
	const { advancedOptions } = useCreateAlertState();

	const schedule = useMemo(() => {
		if (advancedOptions.evaluationCadence.mode === 'rrule') {
			return buildAlertScheduleFromRRule(
				advancedOptions.evaluationCadence.rrule.rrule,
				advancedOptions.evaluationCadence.rrule.date,
				advancedOptions.evaluationCadence.rrule.startAt,
				15,
			);
		}
		return buildAlertScheduleFromCustomSchedule(
			advancedOptions.evaluationCadence.custom.repeatEvery,
			advancedOptions.evaluationCadence.custom.occurence,
			advancedOptions.evaluationCadence.custom.startAt,
			15,
		);
	}, [advancedOptions.evaluationCadence]);

	return (
		<Dialog
			open={isOpen}
			onClose={(): void => setIsOpen(false)}
			title="Evaluation cadence"
			width="wide"
		>
			<div className="evaluation-cadence-preview">
				<ScheduleList
					schedule={schedule}
					currentTimezone={advancedOptions.evaluationCadence.custom.timezone}
				/>
			</div>
		</Dialog>
	);
}

export default EvaluationCadencePreview;
