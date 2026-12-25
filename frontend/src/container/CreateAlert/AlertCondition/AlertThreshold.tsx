import { SyntheticEvent, useEffect } from 'react';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import classNames from 'classnames';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { Plus } from '@signozhq/icons';

import OptionSelect from '../components/OptionSelect/OptionSelect';
import { useCreateAlertState } from '../context';
import {
	INITIAL_EVALUATION_WINDOW_STATE,
	THRESHOLD_MATCH_TYPE_OPTIONS,
	THRESHOLD_OPERATOR_OPTIONS,
} from '../context/constants';
import {
	AlertThresholdMatchType,
	AlertThresholdOperator,
} from '../context/types';
import EvaluationSettings from '../EvaluationSettings/EvaluationSettings';
import { normalizeMatchType, normalizeOperator } from '../utils';
import ThresholdItem from './ThresholdItem';
import { AnomalyAndThresholdProps } from './types';
import { useThresholdList } from './useThresholdList';
import {
	getCategoryByOptionId,
	getCategorySelectOptionByName,
	getMatchTypeTooltip,
	getQueryNames,
	RoutingPolicyBanner,
} from './utils';

import './styles.scss';
import '../EvaluationSettings/styles.scss';

const stopPropagation = (event: SyntheticEvent): void =>
	event.stopPropagation();

function AlertThreshold({
	channels,
	isLoadingChannels,
	isErrorChannels,
	refreshChannels,
}: AnomalyAndThresholdProps): JSX.Element {
	const {
		alertState,
		thresholdState,
		setThresholdState,
		setEvaluationWindow,
		notificationSettings,
		setNotificationSettings,
	} = useCreateAlertState();

	const { currentQuery } = useQueryBuilder();
	const queryNames = getQueryNames(currentQuery);

	useEffect(() => {
		if (
			queryNames.length > 0 &&
			!queryNames.some((query) => query.value === thresholdState.selectedQuery)
		) {
			setThresholdState({
				type: 'SET_SELECTED_QUERY',
				payload: queryNames[0].value,
			});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [queryNames, thresholdState.selectedQuery]);

	const selectedCategory = getCategoryByOptionId(alertState.yAxisUnit || '');
	const categorySelectOptions = getCategorySelectOptionByName(
		selectedCategory || '',
	);

	const { addThreshold, removeThreshold, updateThreshold } = useThresholdList();

	const normalizedOperator =
		normalizeOperator(thresholdState.operator) ?? AlertThresholdOperator.IS_ABOVE;

	const matchTypeOptionsWithTooltips = THRESHOLD_MATCH_TYPE_OPTIONS.map(
		(option) => ({
			value: option.value,
			displayValue: option.label,
			label: (
				<Tooltip
					side="left"
					title={
						// The tooltip is a React child of the row, so a click on its text would
						// pick the row.
						<div
							role="presentation"
							className="match-type-tooltip"
							onClick={stopPropagation}
							onMouseDown={stopPropagation}
							onMouseUp={stopPropagation}
							onPointerDown={stopPropagation}
						>
							{getMatchTypeTooltip(option.value, normalizedOperator)}
						</div>
					}
				>
					<span className="match-type-option">{option.label}</span>
				</Tooltip>
			),
		}),
	);

	const handleSetEvaluationDetailsForMeter = (): void => {
		setEvaluationWindow({
			type: 'SET_INITIAL_STATE_FOR_METER',
		});

		setThresholdState({
			type: 'SET_MATCH_TYPE',
			payload: AlertThresholdMatchType.IN_TOTAL,
		});
	};

	const handleSelectedQueryChange = (value: string): void => {
		// loop through currenttQuery and find the query that matches the selected query
		const query = currentQuery?.builder?.queryData.find(
			(query) => query.queryName === value,
		);

		const currentSelectedQuery = currentQuery?.builder?.queryData.find(
			(query) => query.queryName === thresholdState.selectedQuery,
		);

		const newSelectedQuerySource = query?.source || '';
		const currentSelectedQuerySource = currentSelectedQuery?.source || '';

		if (newSelectedQuerySource === currentSelectedQuerySource) {
			setThresholdState({
				type: 'SET_SELECTED_QUERY',
				payload: value,
			});

			return;
		}

		if (newSelectedQuerySource === 'meter') {
			handleSetEvaluationDetailsForMeter();
		} else {
			setEvaluationWindow({
				type: 'SET_INITIAL_STATE',
				payload: INITIAL_EVALUATION_WINDOW_STATE,
			});
		}

		setThresholdState({
			type: 'SET_SELECTED_QUERY',
			payload: value,
		});
	};

	return (
		<div
			className={classNames(
				'alert-threshold-container',
				'condensed-alert-threshold-container',
			)}
		>
			{/* Main condition sentence */}
			<div className="alert-condition-sentences">
				<div className="alert-condition-sentence">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
					>
						Send a notification when
					</Typography>
					<OptionSelect
						ariaLabel="Query"
						placeholder="Query"
						value={thresholdState.selectedQuery}
						onChange={handleSelectedQueryChange}
						width={80}
						options={queryNames}
						testId="alert-threshold-query-select"
					/>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
					>
						is
					</Typography>
					<OptionSelect
						value={
							normalizeOperator(thresholdState.operator) ?? thresholdState.operator
						}
						onChange={(value): void => {
							setThresholdState({
								type: 'SET_OPERATOR',
								payload: value,
							});
						}}
						width={180}
						ariaLabel="Operator"
						placeholder="Select operator"
						options={THRESHOLD_OPERATOR_OPTIONS}
						testId="alert-threshold-operator-select"
					/>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="p"
						textOverflow="wrap"
					>
						the threshold(s)
					</Typography>
					<OptionSelect
						value={
							normalizeMatchType(thresholdState.matchType) ?? thresholdState.matchType
						}
						onChange={(value): void => {
							setThresholdState({
								type: 'SET_MATCH_TYPE',
								payload: value,
							});
						}}
						width={180}
						ariaLabel="Match type"
						placeholder="Select match type"
						options={matchTypeOptionsWithTooltips}
						testId="alert-threshold-match-type-select"
					/>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="div"
						display="flex"
						gap={4}
						textOverflow="wrap"
					>
						during the <EvaluationSettings />
					</Typography>
				</div>
			</div>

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
						units={categorySelectOptions}
						isErrorChannels={isErrorChannels}
						refreshChannels={refreshChannels}
					/>
				))}
				<Button
					variant="dashed"
					color="secondary"
					size="md"
					prefix={<Plus size={14} />}
					onClick={(): void => addThreshold()}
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

export default AlertThreshold;
