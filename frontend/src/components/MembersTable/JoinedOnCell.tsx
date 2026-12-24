import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { useTimezone } from 'providers/Timezone';

import styles from './MembersTable.module.scss';

function JoinedOnCell({ joinedOn }: { joinedOn: string | null }): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	if (!joinedOn || Number.isNaN(new Date(joinedOn).getTime())) {
		return <span className={styles.joinedDash}>—</span>;
	}

	return (
		<span className={styles.joinedDate}>
			{formatTimezoneAdjustedTimestamp(joinedOn, DATE_TIME_FORMATS.DASH_DATETIME)}
		</span>
	);
}

export default JoinedOnCell;
