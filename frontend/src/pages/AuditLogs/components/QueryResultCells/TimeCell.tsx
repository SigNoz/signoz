import TanStackTable from 'components/TanStackTableView';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';

interface TimeCellProps {
	date: string;
}

export function TimeCell({ date }: TimeCellProps): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	return (
		<TanStackTable.Text data-testid="audit-logs-time-cell">
			{formatTimezoneAdjustedTimestamp(date, DATE_TIME_FORMATS.ISO_DATETIME_MS)}
		</TanStackTable.Text>
	);
}
