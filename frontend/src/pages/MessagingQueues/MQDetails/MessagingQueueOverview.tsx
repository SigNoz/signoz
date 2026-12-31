import { Dispatch, SetStateAction, useMemo } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { useAppLocation } from 'lib/router/useAppLocation';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import useUrlQuery from 'hooks/useUrlQuery';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';

import {
	MessagingQueuesViewType,
	MessagingQueuesViewTypeOptions,
	ProducerLatencyOptions,
	setConfigDetail,
} from '../MessagingQueuesUtils';
import { getOverviewTableSpec } from './MQTables/kafkaTableSpecs';
import MessagingQueuesTable from './MQTables/MQTables';

import './MQDetails.style.scss';

type SelectedViewType = keyof typeof MessagingQueuesViewType;

function ProducerLatencyTabs({
	option,
	setOption,
}: {
	option: ProducerLatencyOptions;
	setOption: Dispatch<SetStateAction<ProducerLatencyOptions>>;
}): JSX.Element {
	const urlQuery = useUrlQuery();
	const location = useAppLocation();

	return (
		<ToggleGroup
			testId="mq-producer-latency-toggle"
			variant="outlined"
			color="secondary"
			size="sm"
			type="single"
			onChange={(value: string): void => {
				setConfigDetail(urlQuery, location, {});
				setOption(value as ProducerLatencyOptions);
			}}
			value={option}
			items={[
				{
					value: ProducerLatencyOptions.Producers,
					label: ProducerLatencyOptions.Producers,
				},
				{
					value: ProducerLatencyOptions.Consumers,
					label: ProducerLatencyOptions.Consumers,
				},
			]}
		/>
	);
}

function MessagingQueueOverview({
	selectedView,
	option,
	setOption,
}: {
	selectedView: MessagingQueuesViewTypeOptions;
	option: ProducerLatencyOptions;
	setOption: Dispatch<SetStateAction<ProducerLatencyOptions>>;
}): JSX.Element {
	const { maxTime, minTime } = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

	const spec = useMemo(
		() => getOverviewTableSpec(selectedView, option),
		[selectedView, option],
	);

	return (
		<div className="mq-overview-container">
			{selectedView === MessagingQueuesViewType.producerLatency.value ? (
				<ProducerLatencyTabs option={option} setOption={setOption} />
			) : (
				<div className="mq-overview-title">
					{MessagingQueuesViewType[selectedView as SelectedViewType].label}
				</div>
			)}
			<MessagingQueuesTable
				selectedView={selectedView}
				spec={spec}
				startMs={minTime / NANO_SECOND_MULTIPLIER}
				endMs={maxTime / NANO_SECOND_MULTIPLIER}
				validConfigPresent
				type="Overview"
				option={option}
			/>
		</div>
	);
}
export default MessagingQueueOverview;
