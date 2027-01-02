import { useCallback, useMemo } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { Select, Tooltip } from 'antd';
import { Typography } from '@signozhq/ui/typography';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { useGetQueryRange } from 'hooks/queryBuilder/useGetQueryRange';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { Info } from '@signozhq/icons';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';
import { getGraphType } from 'utils/getGraphType';

import { ALL_SELECTED_VALUE } from '../constants';
import { useCreateAlertState } from '../context';
import {
	canFetchExpressionQueryLabels,
	getBuilderGroupByKeys,
	getLabelKeysFromQueryRangePayload,
	isExpressionQueryType,
} from './utils';

function MultipleNotifications(): JSX.Element {
	const { notificationSettings, setNotificationSettings } =
		useCreateAlertState();
	const { currentQuery, stagedQuery, panelType } = useQueryBuilder();
	const { selectedTime: selectedInterval } = useSelector<
		AppState,
		GlobalReducer
	>((state) => state.globalTime);

	const isAllOptionSelected = useMemo(
		() =>
			notificationSettings.multipleNotifications?.includes(ALL_SELECTED_VALUE),
		[notificationSettings.multipleNotifications],
	);

	const queryForRange = stagedQuery ?? currentQuery;
	const shouldFetchExpressionLabels =
		isExpressionQueryType(currentQuery.queryType) &&
		canFetchExpressionQueryLabels(queryForRange);
	const graphType = panelType || PANEL_TYPES.TIME_SERIES;

	const queryResponse = useGetQueryRange(
		{
			query: queryForRange,
			globalSelectedInterval: selectedInterval,
			graphType: getGraphType(graphType),
			selectedTime: 'GLOBAL_TIME',
			originalGraphType: graphType,
		},
		{
			queryKey: [
				REACT_QUERY_KEY.GET_QUERY_RANGE,
				'ALERT_NOTIFICATION_GROUP_BY',
				JSON.stringify(queryForRange),
				selectedInterval,
			],
			enabled: shouldFetchExpressionLabels,
		},
	);

	const spaceAggregationOptions = useMemo(() => {
		const uniqueGroupBys = isExpressionQueryType(currentQuery.queryType)
			? getLabelKeysFromQueryRangePayload(queryResponse.data?.payload)
			: getBuilderGroupByKeys(currentQuery);
		const options = uniqueGroupBys.map((key) => ({
			label: key,
			value: key,
			disabled: isAllOptionSelected,
			'data-testid': 'multiple-notifications-select-option',
		}));
		if (options.length > 0) {
			return [
				{
					label: 'All',
					value: ALL_SELECTED_VALUE,
					'data-testid': 'multiple-notifications-select-option',
				},
				...options,
			];
		}
		return options;
	}, [currentQuery, isAllOptionSelected, queryResponse.data?.payload]);

	const isMultipleNotificationsEnabled = spaceAggregationOptions.length > 0;

	const onSelectChange = useCallback(
		(newSelectedOptions: string[]): void => {
			const currentSelectedOptions = notificationSettings.multipleNotifications;
			const allOptionLastSelected =
				!currentSelectedOptions?.includes(ALL_SELECTED_VALUE) &&
				newSelectedOptions.includes(ALL_SELECTED_VALUE);
			if (allOptionLastSelected) {
				setNotificationSettings({
					type: 'SET_MULTIPLE_NOTIFICATIONS',
					payload: [ALL_SELECTED_VALUE],
				});
			} else {
				setNotificationSettings({
					type: 'SET_MULTIPLE_NOTIFICATIONS',
					payload: newSelectedOptions,
				});
			}
		},
		[setNotificationSettings, notificationSettings.multipleNotifications],
	);

	const groupByDescription = useMemo(() => {
		if (isAllOptionSelected) {
			return 'All = grouping of alerts is disabled';
		}
		if (notificationSettings.multipleNotifications?.length) {
			return `Alerts with same ${notificationSettings.multipleNotifications?.join(
				', ',
			)} will be grouped`;
		}
		return 'Empty = all matching alerts combined into one notification';
	}, [isAllOptionSelected, notificationSettings.multipleNotifications]);

	const multipleNotificationsInput = useMemo(() => {
		const placeholder = isMultipleNotificationsEnabled
			? 'Select fields to group by (optional)'
			: 'No grouping fields available';
		return (
			<Tooltip
				title={
					isMultipleNotificationsEnabled
						? undefined
						: "Add 'Group by' fields to your query to enable alert grouping"
				}
			>
				<div>
					<Select
						options={spaceAggregationOptions}
						onChange={onSelectChange}
						value={notificationSettings.multipleNotifications}
						mode="multiple"
						placeholder={placeholder}
						disabled={!isMultipleNotificationsEnabled}
						aria-disabled={!isMultipleNotificationsEnabled}
						maxTagCount={3}
						data-testid="multiple-notifications-select"
					/>
					{isMultipleNotificationsEnabled && (
						<Typography
							variant="paragraph"
							size="small"
							weight="regular"
							color="secondary"
							as="p"
							marginTop={2}
							textOverflow="wrap"
						>
							{groupByDescription}
						</Typography>
					)}
				</div>
			</Tooltip>
		);
	}, [
		groupByDescription,
		isMultipleNotificationsEnabled,
		notificationSettings.multipleNotifications,
		onSelectChange,
		spaceAggregationOptions,
	]);

	return (
		<div className="multiple-notifications-container">
			<div className="multiple-notifications-header">
				<Typography
					variant="paragraph"
					size="base"
					weight="medium"
					color="main"
					as="p"
					display="flex"
					gap={4}
					textOverflow="wrap"
				>
					Group alerts by{' '}
					<Tooltip title="Group similar alerts together to reduce notification volume. Leave empty to combine all matching alerts into one notification without grouping.">
						<Info size={16} />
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
					Combine alerts with the same field values into a single notification.
				</Typography>
			</div>
			{multipleNotificationsInput}
		</div>
	);
}

export default MultipleNotifications;
