import { useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Tooltip } from '@signozhq/ui/tooltip';
import AuthZSelect from 'lib/authz/components/AuthZSelect/AuthZSelect';
import { Typography } from '@signozhq/ui/typography';
import { CircleX, Trash } from '@signozhq/icons';
import NotificationChannelsNotFound from 'components/NotificationChannelsNotFound/NotificationChannelsNotFound';

import OptionSelect from '../components/OptionSelect/OptionSelect';
import { useCreateAlertState } from '../context';
import { AlertThresholdOperator } from '../context/types';
import { normalizeOperator } from '../utils';
import { ThresholdItemProps } from './types';
import { useAlertRuleChannelAccess } from './useAlertRuleChannelAccess';

function ThresholdItem({
	threshold,
	updateThreshold,
	removeThreshold,
	showRemoveButton,
	channels,
	units,
	isErrorChannels,
	refreshChannels,
	isLoadingChannels,
	isAnomaly = false,
}: ThresholdItemProps): JSX.Element {
	const { thresholdState, notificationSettings } = useCreateAlertState();
	const { options: channelOptions, onPickerVisibleChange } =
		useAlertRuleChannelAccess(
			threshold,
			channels,
			`threshold-${threshold.label}-channel-option`,
		);
	const [showRecoveryThreshold, setShowRecoveryThreshold] = useState(false);

	const hasUnits = units.length > 0;
	const yAxisUnitSelect = (
		<OptionSelect
			ariaLabel="Unit"
			placeholder="Unit"
			value={threshold.unit || null}
			onChange={(value): void => updateThreshold(threshold.id, 'unit', value)}
			width={150}
			options={units}
			disabled={!hasUnits}
			disabledTooltip="No compatible units available"
			testId="threshold-unit-select"
		/>
	);

	const getOperatorSymbol = (): string => {
		switch (normalizeOperator(thresholdState.operator)) {
			case AlertThresholdOperator.IS_ABOVE:
				return '>';
			case AlertThresholdOperator.IS_BELOW:
				return '<';
			case AlertThresholdOperator.IS_EQUAL_TO:
				return '=';
			case AlertThresholdOperator.IS_NOT_EQUAL_TO:
				return '!=';
			case AlertThresholdOperator.IS_ABOVE_OR_EQUAL_TO:
				return '>=';
			case AlertThresholdOperator.IS_BELOW_OR_EQUAL_TO:
				return '<=';
			default:
				return '';
		}
	};

	// const addRecoveryThreshold = (): void => {
	// 	setShowRecoveryThreshold(true);
	// 	updateThreshold(threshold.id, 'recoveryThresholdValue', 0);
	// };

	const removeRecoveryThreshold = (): void => {
		setShowRecoveryThreshold(false);
		updateThreshold(threshold.id, 'recoveryThresholdValue', null);
	};

	return (
		<div key={threshold.id} className="threshold-item">
			<div className="threshold-row">
				<div className="threshold-indicator">
					<div
						className="threshold-dot"
						data-testid="threshold-dot"
						style={{ backgroundColor: threshold.color }}
					/>
				</div>
				<div className="threshold-controls">
					<Input
						placeholder="Enter threshold name"
						value={threshold.label}
						onChange={(e): void =>
							updateThreshold(threshold.id, 'label', e.target.value)
						}
						width={200}
						testId="threshold-name-input"
					/>
					{isAnomaly ? (
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="secondary"
							as="p"
							textOverflow="wrap"
						>
							at
						</Typography>
					) : (
						<>
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="secondary"
								as="p"
								textOverflow="wrap"
							>
								on value
							</Typography>
							<span className="sentence-text highlighted-text">
								<Typography
									variant="paragraph"
									size="base"
									weight="bold"
									color="inherit"
									as="span"
									textOverflow="wrap"
								>
									{getOperatorSymbol()}
								</Typography>
							</span>
						</>
					)}
					<Input
						placeholder="Enter threshold value"
						value={threshold.thresholdValue}
						onChange={(e): void =>
							updateThreshold(threshold.id, 'thresholdValue', e.target.value)
						}
						width={100}
						type="number"
						testId="threshold-value-input"
					/>
					{isAnomaly ? (
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="secondary"
							as="p"
							textOverflow="wrap"
						>
							deviations
						</Typography>
					) : (
						yAxisUnitSelect
					)}
					{!notificationSettings.routingPolicies && (
						<>
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="secondary"
								as="p"
								textOverflow="wrap"
							>
								send to
							</Typography>
							<AuthZSelect
								value={threshold.channels}
								onChange={(value): void =>
									updateThreshold(threshold.id, 'channels', value)
								}
								data-testid="threshold-notification-channel-select"
								style={{ width: 350 }}
								options={channelOptions}
								onDropdownVisibleChange={onPickerVisibleChange}
								placeholder="Select notification channels"
								maxTagCount={2}
								maxTagTextLength={10}
								status={isErrorChannels ? 'error' : undefined}
								disabled={isLoadingChannels}
								notFoundContent={
									<NotificationChannelsNotFound onRefresh={refreshChannels} />
								}
							/>
						</>
					)}
					{showRecoveryThreshold && (
						<>
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="secondary"
								as="p"
								textOverflow="wrap"
							>
								recover on
							</Typography>
							<Input
								placeholder="Enter recovery threshold value"
								value={threshold.recoveryThresholdValue ?? ''}
								onChange={(e): void =>
									updateThreshold(threshold.id, 'recoveryThresholdValue', e.target.value)
								}
								width={100}
								type="number"
								testId="recovery-threshold-value-input"
							/>
							<Tooltip title="Remove recovery threshold">
								<Button
									icon
									variant="outlined"
									color="secondary"
									size="md"
									aria-label="Remove recovery threshold"
									onClick={removeRecoveryThreshold}
									testId="remove-recovery-threshold-button"
								>
									<Trash size={16} />
								</Button>
							</Tooltip>
						</>
					)}
					{/* TODO: Add recovery threshold back once the functionality is implemented */}
					{/* {!showRecoveryThreshold && (
							<Tooltip title="Add recovery threshold">
								<Button
									type="default"
									icon={<ChartLine size={16} />}
									className="icon-btn"
									onClick={addRecoveryThreshold}
								/>
							</Tooltip>
						)} */}
					{showRemoveButton && (
						<Tooltip title="Remove threshold">
							<Button
								icon
								variant="outlined"
								color="secondary"
								size="md"
								aria-label="Remove threshold"
								onClick={(): void => removeThreshold(threshold.id)}
								testId="remove-threshold-button"
							>
								<CircleX size={16} />
							</Button>
						</Tooltip>
					)}
				</div>
			</div>
		</div>
	);
}

export default ThresholdItem;
