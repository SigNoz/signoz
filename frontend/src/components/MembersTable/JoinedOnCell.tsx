import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';

import styles from './MembersTable.module.scss';

function JoinedOnCell({ joinedOn }: { joinedOn: string | null }): JSX.Element {
	const { formatTimezoneAdjustedTimestampOptional } = useTimezone();

	const text = formatTimezoneAdjustedTimestampOptional(
		joinedOn ?? undefined,
		DATE_TIME_FORMATS.DASH_DATETIME,
	);

	return (
		<span className={text === '—' ? styles.joinedDash : styles.joinedDate}>
			{text}
		</span>
	);
}

export default JoinedOnCell;
