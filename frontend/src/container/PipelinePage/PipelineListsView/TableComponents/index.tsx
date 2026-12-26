import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';
import { PipelineData, ProcessorData } from 'types/api/pipeline/def';

import PipelineFilterSummary from './PipelineFilterSummary';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';
import PipelineIndexIcon from '../AddNewProcessor/PipelineIndexIcon';
import ProcessorIndexIcon from '../ProcessorIndexIcon';

function CreatedAtComponent({ createdAt }: { createdAt: string }): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	return (
		<span className={listStyles.columnData}>
			{formatTimezoneAdjustedTimestamp(
				createdAt,
				DATE_TIME_FORMATS.UTC_MONTH_FULL,
			)}
		</span>
	);
}

function TableComponents({
	columnKey,
	record,
}: TableComponentsProps): JSX.Element | null {
	switch (columnKey) {
		case 'orderId':
			return <PipelineIndexIcon>{record.orderId}</PipelineIndexIcon>;
		case 'id':
			return <ProcessorIndexIcon>{record.orderId}</ProcessorIndexIcon>;
		case 'name':
			return <div className={listStyles.listData}>{record.name}</div>;
		case 'filter':
			return 'filter' in record ? (
				<PipelineFilterSummary filter={record.filter} />
			) : null;
		case 'createdAt':
			return 'createdAt' in record ? (
				<CreatedAtComponent createdAt={record.createdAt} />
			) : null;
		case 'createdBy':
			return 'createdBy' in record ? (
				<span className={listStyles.columnData}>{record.createdBy}</span>
			) : null;
		default:
			return null;
	}
}

interface TableComponentsProps {
	columnKey: string;
	record: PipelineData | ProcessorData;
}

export default TableComponents;
