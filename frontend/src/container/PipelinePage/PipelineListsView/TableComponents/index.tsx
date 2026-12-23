import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';
import { PipelineData, ProcessorData } from 'types/api/pipeline/def';

import { PipelineIndexIcon } from '../AddNewProcessor/styles';
import { ColumnDataStyle, ListDataStyle, ProcessorIndexIcon } from '../styles';
import PipelineFilterSummary from './PipelineFilterSummary';

function CreatedAtComponent({ createdAt }: { createdAt: string }): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	return (
		<ColumnDataStyle>
			{formatTimezoneAdjustedTimestamp(
				createdAt,
				DATE_TIME_FORMATS.UTC_MONTH_FULL,
			)}
		</ColumnDataStyle>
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
			return <ListDataStyle>{record.name}</ListDataStyle>;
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
				<ColumnDataStyle>{record.createdBy}</ColumnDataStyle>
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
