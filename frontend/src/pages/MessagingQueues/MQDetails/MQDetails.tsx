import { Dispatch, SetStateAction, useEffect, useMemo, useState } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { QueryParams } from 'constants/query';
import useUrlQuery from 'hooks/useUrlQuery';
import { isEmpty } from 'lodash-es';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';

import {
	ConsumerLagDetailTitle,
	MessagingQueueServiceDetailType,
	MessagingQueuesViewType,
	MessagingQueuesViewTypeOptions,
	ProducerLatencyOptions,
	SelectedTimelineQuery,
} from '../MessagingQueuesUtils';
import { getDetailTableSpec } from './MQTables/kafkaTableSpecs';
import MessagingQueuesTable from './MQTables/MQTables';

import './MQDetails.style.scss';

const MQServiceDetailTypePerView = (
	producerLatencyOption: ProducerLatencyOptions,
): Record<string, MessagingQueueServiceDetailType[]> => ({
	[MessagingQueuesViewType.consumerLag.value]: [
		MessagingQueueServiceDetailType.ProducerDetails,
		MessagingQueueServiceDetailType.ConsumerDetails,
		MessagingQueueServiceDetailType.NetworkLatency,
	],
	[MessagingQueuesViewType.partitionLatency.value]: [
		MessagingQueueServiceDetailType.ProducerDetails,
		MessagingQueueServiceDetailType.ConsumerDetails,
	],
	[MessagingQueuesViewType.producerLatency.value]: [
		producerLatencyOption === ProducerLatencyOptions.Consumers
			? MessagingQueueServiceDetailType.ConsumerDetails
			: MessagingQueueServiceDetailType.ProducerDetails,
	],
});

interface MessagingQueuesOptionsProps {
	currentTab: MessagingQueueServiceDetailType;
	setCurrentTab: Dispatch<SetStateAction<MessagingQueueServiceDetailType>>;
	selectedView: MessagingQueuesViewTypeOptions;
	producerLatencyOption: ProducerLatencyOptions;
}

function MessagingQueuesOptions({
	currentTab,
	setCurrentTab,
	selectedView,
	producerLatencyOption,
}: MessagingQueuesOptionsProps): JSX.Element {
	const handleChange = (value: MessagingQueueServiceDetailType): void => {
		setCurrentTab(value);
	};

	const detailTypes =
		MQServiceDetailTypePerView(producerLatencyOption)[selectedView] || [];

	return (
		<ToggleGroup
			testId="mq-detail-type-toggle"
			variant="outlined"
			color="secondary"
			size="sm"
			type="single"
			onChange={(value: string): void =>
				handleChange(value as MessagingQueueServiceDetailType)
			}
			value={currentTab}
			items={detailTypes.map((detailType) => ({
				value: detailType,
				label: ConsumerLagDetailTitle[detailType],
			}))}
		/>
	);
}

const checkValidityOfDetailConfigs = (
	selectedTimelineQuery: SelectedTimelineQuery,
	selectedView: MessagingQueuesViewTypeOptions,
	currentTab: MessagingQueueServiceDetailType,
	configDetails?: {
		[key: string]: string;
	},
): boolean => {
	if (selectedView === MessagingQueuesViewType.consumerLag.value) {
		return !(
			isEmpty(selectedTimelineQuery) ||
			(!selectedTimelineQuery?.group &&
				!selectedTimelineQuery?.topic &&
				!selectedTimelineQuery?.partition)
		);
	}

	if (selectedView === MessagingQueuesViewType.partitionLatency.value) {
		if (isEmpty(configDetails)) {
			return false;
		}

		return Boolean(configDetails?.topic && configDetails?.partition);
	}

	if (selectedView === MessagingQueuesViewType.producerLatency.value) {
		if (isEmpty(configDetails)) {
			return false;
		}

		return Boolean(configDetails?.topic && configDetails?.service_name);
	}

	return false;
};

function MessagingQueuesDetails({
	selectedView,
	producerLatencyOption,
}: {
	selectedView: MessagingQueuesViewTypeOptions;
	producerLatencyOption: ProducerLatencyOptions;
}): JSX.Element {
	const [currentTab, setCurrentTab] = useState<MessagingQueueServiceDetailType>(
		MessagingQueueServiceDetailType.ProducerDetails,
	);

	useEffect(() => {
		if (
			producerLatencyOption &&
			selectedView === MessagingQueuesViewType.producerLatency.value
		) {
			setCurrentTab(
				producerLatencyOption === ProducerLatencyOptions.Consumers
					? MessagingQueueServiceDetailType.ConsumerDetails
					: MessagingQueueServiceDetailType.ProducerDetails,
			);
		}
	}, [selectedView, producerLatencyOption]);

	const urlQuery = useUrlQuery();
	const timelineQuery = decodeURIComponent(
		urlQuery.get(QueryParams.selectedTimelineQuery) || '',
	);

	const timelineQueryData: SelectedTimelineQuery = useMemo(
		() => (timelineQuery ? JSON.parse(timelineQuery) : {}),
		[timelineQuery],
	);

	const configDetails = decodeURIComponent(
		urlQuery.get(QueryParams.configDetail) || '',
	);

	const configDetailQueryData: {
		[key: string]: string;
	} = useMemo(
		() => (configDetails ? JSON.parse(configDetails) : {}),
		[configDetails],
	);

	const { maxTime, minTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const spec = useMemo(
		() =>
			getDetailTableSpec({
				selectedView,
				detailType: currentTab,
				timelineQuery: timelineQueryData,
				configDetails: configDetailQueryData,
			}),
		[selectedView, currentTab, timelineQueryData, configDetailQueryData],
	);

	const isConsumerLag =
		selectedView === MessagingQueuesViewType.consumerLag.value;

	return (
		<div className="mq-details">
			<MessagingQueuesOptions
				currentTab={currentTab}
				setCurrentTab={setCurrentTab}
				selectedView={selectedView}
				producerLatencyOption={producerLatencyOption}
			/>
			<MessagingQueuesTable
				currentTab={currentTab}
				selectedView={selectedView}
				spec={spec}
				startMs={
					isConsumerLag
						? (timelineQueryData.start ?? 0)
						: minTime / NANO_SECOND_MULTIPLIER
				}
				endMs={
					isConsumerLag
						? (timelineQueryData.end ?? 0)
						: maxTime / NANO_SECOND_MULTIPLIER
				}
				validConfigPresent={checkValidityOfDetailConfigs(
					timelineQueryData,
					selectedView,
					currentTab,
					configDetailQueryData,
				)}
			/>
		</div>
	);
}

export default MessagingQueuesDetails;
