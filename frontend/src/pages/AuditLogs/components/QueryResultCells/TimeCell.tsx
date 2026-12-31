import { Tooltip } from '@signozhq/ui/tooltip';
import TanStackTable from 'components/TanStackTableView';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';

interface TimeCellProps {
	date: string;
}

export function TimeCell({ date }: TimeCellProps): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	const formatted = formatTimezoneAdjustedTimestamp(
		date,
		DATE_TIME_FORMATS.ISO_DATETIME_MS,
	);

	return (
		<Tooltip title={formatted}>
			<TanStackTable.Text data-testid="audit-logs-time-cell">
				{formatted}
			</TanStackTable.Text>
		</Tooltip>
	);
}
