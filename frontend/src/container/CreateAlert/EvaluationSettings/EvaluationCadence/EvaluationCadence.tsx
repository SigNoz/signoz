import { useEffect, useState } from 'react';
import { Input } from '@signozhq/ui/input';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { Info } from '@signozhq/icons';

import OptionSelect from '../../components/OptionSelect/OptionSelect';
import { useCreateAlertState } from '../../context';
import { ADVANCED_OPTIONS_TIME_UNIT_OPTIONS } from '../../context/constants';
import EditCustomSchedule from './EditCustomSchedule';
import EvaluationCadenceDetails from './EvaluationCadenceDetails';
import EvaluationCadencePreview from './EvaluationCadencePreview';

import './styles.scss';
import '../AdvancedOptionItem/styles.scss';

function EvaluationCadence(): JSX.Element {
	const { advancedOptions, setAdvancedOptions } = useCreateAlertState();

	const [
		isEvaluationCadenceDetailsVisible,
		setIsEvaluationCadenceDetailsVisible,
	] = useState(false);
	const [isCustomScheduleButtonVisible, setIsCustomScheduleButtonVisible] =
		useState(true);
	const [
		isEvaluationCadencePreviewVisible,
		setIsEvaluationCadencePreviewVisible,
	] = useState(false);
	const [isEditCustomScheduleVisible, setIsEditCustomScheduleVisible] = useState(
		() => advancedOptions.evaluationCadence.mode !== 'default',
	);

	useEffect(() => {
		setIsEditCustomScheduleVisible(
			advancedOptions.evaluationCadence.mode !== 'default',
		);
	}, [advancedOptions.evaluationCadence.mode]);

	// const showCustomSchedule = (): void => {
	// 	setIsEvaluationCadenceDetailsVisible(true);
	// 	setIsCustomScheduleButtonVisible(false);
	// };

	return (
		<div className="evaluation-cadence-container">
			<div className="advanced-option-item evaluation-cadence-item">
				<div className="advanced-option-item-left-content">
					<Typography
						variant="paragraph"
						size="base"
						weight="medium"
						color="secondary"
						as="p"
						display="flex"
						gap={4}
						textOverflow="wrap"
					>
						How often to check
						<Tooltip title="Controls how frequently the alert evaluates your conditions. For most alerts, 1-5 minutes is sufficient.">
							<Info data-testid="evaluation-cadence-tooltip-icon" size={16} />
						</Tooltip>
					</Typography>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						How frequently this alert checks your data. Default: Every 1 minute
					</Typography>
				</div>
				{isCustomScheduleButtonVisible && (
					<div
						className="advanced-option-item-right-content"
						data-testid="evaluation-cadence-input-group"
					>
						<div className="advanced-option-item-input-group">
							<Input
								type="number"
								placeholder="Enter time"
								width={180}
								value={advancedOptions.evaluationCadence.default.value}
								onChange={(value): void =>
									setAdvancedOptions({
										type: 'SET_EVALUATION_CADENCE',
										payload: {
											...advancedOptions.evaluationCadence,
											default: {
												...advancedOptions.evaluationCadence.default,
												value: Number(value.target.value),
											},
										},
									})
								}
								testId="evaluation-cadence-duration-input"
							/>
							<OptionSelect
								ariaLabel="Evaluation cadence unit"
								options={ADVANCED_OPTIONS_TIME_UNIT_OPTIONS}
								placeholder="Select time unit"
								width={120}
								value={advancedOptions.evaluationCadence.default.timeUnit}
								onChange={(value): void =>
									setAdvancedOptions({
										type: 'SET_EVALUATION_CADENCE',
										payload: {
											...advancedOptions.evaluationCadence,
											default: {
												...advancedOptions.evaluationCadence.default,
												timeUnit: value,
											},
										},
									})
								}
								testId="evaluation-cadence-unit-select"
							/>
						</div>
						{/* TODO: Add custom schedule back once the functionality is implemented */}
						{/* <Button
							className="advanced-option-item-button"
							onClick={showCustomSchedule}
						>
							<Plus size={12} />
							<Typography.Text>Add custom schedule</Typography.Text>
						</Button> */}
					</div>
				)}
			</div>
			{isEditCustomScheduleVisible && (
				<EditCustomSchedule
					setIsEvaluationCadenceDetailsVisible={setIsEvaluationCadenceDetailsVisible}
					setIsPreviewVisible={setIsEvaluationCadencePreviewVisible}
				/>
			)}
			{isEvaluationCadenceDetailsVisible && (
				<EvaluationCadenceDetails
					isOpen={isEvaluationCadenceDetailsVisible}
					setIsOpen={setIsEvaluationCadenceDetailsVisible}
					setIsCustomScheduleButtonVisible={setIsCustomScheduleButtonVisible}
				/>
			)}
			{isEvaluationCadencePreviewVisible && (
				<EvaluationCadencePreview
					isOpen={isEvaluationCadencePreviewVisible}
					setIsOpen={setIsEvaluationCadencePreviewVisible}
				/>
			)}
		</div>
	);
}

export default EvaluationCadence;
