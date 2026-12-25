import React from 'react';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';
import { PipelineData, ProcessorData } from 'types/api/pipeline/def';

import PipelineFilterSummary from './PipelineFilterSummary';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';
import PipelineIndexIcon from '../AddNewProcessor/PipelineIndexIcon';
import ProcessorIndexIcon from '../ProcessorIndexIcon';

function CreatedAtComponent({ record }: { record: Record }): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	return (
		<span className={listStyles.columnData}>
			{formatTimezoneAdjustedTimestamp(record, DATE_TIME_FORMATS.UTC_MONTH_FULL)}
		</span>
	);
}

const componentMap: ComponentMap = {
	orderId: ({ record }) => <PipelineIndexIcon>{record}</PipelineIndexIcon>,
	createdAt: ({ record }) => <CreatedAtComponent record={record} />,
	id: ({ record }) => <ProcessorIndexIcon>{record}</ProcessorIndexIcon>,
	name: ({ record }) => <div className={listStyles.listData}>{record}</div>,
	filter: ({ record }) => <PipelineFilterSummary filter={record} />,
};

function TableComponents({
	columnKey,
	record,
}: TableComponentsProps): JSX.Element {
	const Component =
		componentMap[columnKey] ??
		(({ record }): JSX.Element => (
			<span className={listStyles.columnData}>{record}</span>
		));

	return <Component record={record} />;
}

type ComponentMap = {
	[key: string]: React.FC<{ record: Record }>;
};

export type Record = PipelineData['orderId'] &
	PipelineData['filter'] &
	ProcessorData;

interface TableComponentsProps {
	columnKey: string;
	record: Record;
}

export default TableComponents;
