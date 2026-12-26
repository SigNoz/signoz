import { useCallback, useMemo } from 'react';
import { Tooltip } from '@signozhq/ui/tooltip';
import {
	Combobox,
	ComboboxItemKind,
	type ComboboxItemType,
} from '@signozhq/ui/combobox';
import { Typography } from '@signozhq/ui/typography';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { Info } from '@signozhq/icons';
import { getActiveBuilder } from 'lib/query/builderSlot';

import { ALL_SELECTED_VALUE } from '../constants';
import { useCreateAlertState } from '../context';

function MultipleNotifications(): JSX.Element {
	const { notificationSettings, setNotificationSettings } =
		useCreateAlertState();
	const { currentQuery } = useQueryBuilder();

	const isAllOptionSelected = useMemo(
		() =>
			Boolean(
				notificationSettings.multipleNotifications?.includes(ALL_SELECTED_VALUE),
			),
		[notificationSettings.multipleNotifications],
	);

	const { queryData } = getActiveBuilder(currentQuery);

	const spaceAggregationOptions = useMemo<ComboboxItemType[]>(() => {
		const allGroupBys = queryData.reduce<string[]>((acc, query) => {
			const groupByKeys = query.groupBy?.map((groupBy) => groupBy.key) || [];
			return [...acc, ...groupByKeys];
		}, []);
		const uniqueGroupBys = [...new Set(allGroupBys)];
		const options = uniqueGroupBys.map((key) => ({
			label: key,
			value: key,
			type: ComboboxItemKind.Item,
			disabled: isAllOptionSelected,
			disabledTooltip: 'All is selected',
			testId: 'multiple-notifications-select-option',
		}));
		if (options.length > 0) {
			return [
				{
					label: 'All',
					value: ALL_SELECTED_VALUE,
					type: ComboboxItemKind.Item,
					testId: 'multiple-notifications-select-option',
				},
				...options,
			];
		}
		return options;
	}, [queryData, isAllOptionSelected]);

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
			<div className="multiple-notifications-input">
				<Combobox
					multiple
					nullable
					items={spaceAggregationOptions}
					onChange={onSelectChange}
					value={notificationSettings.multipleNotifications}
					aria-label="Group alerts by"
					placeholder={placeholder}
					searchInputProps={{ placeholder: 'Search fields' }}
					noContent="No grouping fields available"
					disabled={!isMultipleNotificationsEnabled}
					disabledTooltip="Add 'Group by' fields to your query to enable alert grouping"
					maxDisplayedPills={3}
					testId="multiple-notifications-select"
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
