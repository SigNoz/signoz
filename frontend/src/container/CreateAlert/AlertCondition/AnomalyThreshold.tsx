import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { Plus } from '@signozhq/icons';

import OptionSelect from '../components/OptionSelect/OptionSelect';
import { useCreateAlertState } from '../context';
import {
	ANOMALY_ALGORITHM_OPTIONS,
	ANOMALY_SEASONALITY_OPTIONS,
	ANOMALY_THRESHOLD_MATCH_TYPE_OPTIONS,
	ANOMALY_THRESHOLD_OPERATOR_OPTIONS,
	INITIAL_ANOMALY_THRESHOLD,
} from '../context/constants';
import EvaluationSettings from '../EvaluationSettings/EvaluationSettings';
import { normalizeMatchType, normalizeOperator } from '../utils';
import ThresholdItem from './ThresholdItem';
import { AnomalyAndThresholdProps } from './types';
import { useThresholdList } from './useThresholdList';
import { getQueryNames, RoutingPolicyBanner } from './utils';

function AnomalyThreshold({
	channels,
	isLoadingChannels,
	isErrorChannels,
	refreshChannels,
}: AnomalyAndThresholdProps): JSX.Element {
	const {
		thresholdState,
		setThresholdState,
		notificationSettings,
		setNotificationSettings,
	} = useCreateAlertState();

	const { currentQuery } = useQueryBuilder();

	const queryNames = getQueryNames(currentQuery);

	const { addThreshold, removeThreshold, updateThreshold } = useThresholdList();

	const handleAddThreshold = (): void => {
		addThreshold({
			thresholdValue: Math.max(
				1,
				INITIAL_ANOMALY_THRESHOLD.thresholdValue - thresholdState.thresholds.length,
			),
		});
	};

	return (
		<div className="anomaly-threshold-container">
			<div className="alert-condition-sentences">
				{/* Sentence 1 */}
				<div className="alert-condition-sentence">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
						data-testid="notification-text"
					>
						Send a notification when
					</Typography>
					<OptionSelect
						value={thresholdState.selectedQuery}
						testId="query-select"
						width={80}
						ariaLabel="Query"
						placeholder="Query"
						onChange={(value): void => {
							setThresholdState({
								type: 'SET_SELECTED_QUERY',
								payload: value,
							});
						}}
						options={queryNames}
					/>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
						data-testid="threshold-text"
					>
						is
					</Typography>
					<OptionSelect
						value={
							normalizeOperator(thresholdState.operator) ?? thresholdState.operator
						}
						testId="operator-select"
						width={180}
						ariaLabel="Operator"
						placeholder="Select operator"
						onChange={(value): void => {
							setThresholdState({
								type: 'SET_OPERATOR',
								payload: value,
							});
						}}
						options={ANOMALY_THRESHOLD_OPERATOR_OPTIONS}
					/>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
						data-testid="predicted-data-text"
					>
						the prediction
					</Typography>
					<OptionSelect
						value={
							normalizeMatchType(thresholdState.matchType) ?? thresholdState.matchType
						}
						testId="match-type-select"
						width={180}
						ariaLabel="Match type"
						placeholder="Select match type"
						onChange={(value): void => {
							setThresholdState({
								type: 'SET_MATCH_TYPE',
								payload: value,
							});
						}}
						options={ANOMALY_THRESHOLD_MATCH_TYPE_OPTIONS}
					/>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						display="flex"
						gap={4}
						textOverflow="wrap"
						data-testid="evaluation-window-text"
					>
						during the <EvaluationSettings rollingOnly />
					</Typography>
				</div>
				<div className="alert-condition-sentence">
					{/* Sentence 2 */}
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
						data-testid="using-the-text"
					>
						using the
					</Typography>
					<OptionSelect
						value={thresholdState.algorithm}
						testId="algorithm-select"
						width={140}
						ariaLabel="Algorithm"
						placeholder="Select algorithm"
						onChange={(value): void => {
							setThresholdState({
								type: 'SET_ALGORITHM',
								payload: value,
							});
						}}
						options={ANOMALY_ALGORITHM_OPTIONS}
					/>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
						data-testid="algorithm-with-text"
					>
						algorithm with
					</Typography>
					<OptionSelect
						value={thresholdState.seasonality}
						testId="seasonality-select"
						width={140}
						ariaLabel="Seasonality"
						placeholder="Select seasonality"
						onChange={(value): void => {
							setThresholdState({
								type: 'SET_SEASONALITY',
								payload: value,
							});
						}}
						options={ANOMALY_SEASONALITY_OPTIONS}
					/>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
						data-testid="seasonality-text"
					>
						seasonality
					</Typography>
				</div>
			</div>
			{/* Sentence 3 */}
			<div className="thresholds-section">
				{thresholdState.thresholds.map((threshold, index) => (
					<ThresholdItem
						key={threshold.id}
						threshold={threshold}
						updateThreshold={updateThreshold}
						removeThreshold={removeThreshold}
						showRemoveButton={index !== 0 && thresholdState.thresholds.length > 1}
						channels={channels}
						isLoadingChannels={isLoadingChannels}
						units={[]}
						isErrorChannels={isErrorChannels}
						refreshChannels={refreshChannels}
						isAnomaly
					/>
				))}
				<Button
					variant="dashed"
					color="secondary"
					size="md"
					prefix={<Plus size={14} />}
					onClick={handleAddThreshold}
					testId="add-threshold-button"
				>
					Add Threshold
				</Button>
			</div>
			<RoutingPolicyBanner
				notificationSettings={notificationSettings}
				setNotificationSettings={setNotificationSettings}
			/>
		</div>
	);
}

export default AnomalyThreshold;
