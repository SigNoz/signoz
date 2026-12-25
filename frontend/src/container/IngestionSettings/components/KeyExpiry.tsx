import { CalendarClock, Minus } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';
import { getDaysUntilExpiry } from 'utils/timeUtils';

import { NO_EXPIRY } from '../constants';

const EXPIRING_SOON_DAYS = 3;

interface KeyExpiryProps {
	expiresOn: string;
}

function KeyExpiry({ expiresOn }: KeyExpiryProps): JSX.Element {
	const hasExpiry = expiresOn !== NO_EXPIRY;
	const daysToExpiry = getDaysUntilExpiry(expiresOn);

	if (hasExpiry && daysToExpiry < 0) {
		return (
			<div className="ingestion-key-expires-in danger">
				<CalendarClock size={14} /> Expired on
				<Minus size={12} /> {expiresOn}
			</div>
		);
	}
	if (hasExpiry && daysToExpiry <= EXPIRING_SOON_DAYS) {
		return (
			<div className="ingestion-key-expires-in warning">
				<CalendarClock size={14} /> Expires on
				<Minus size={12} /> {expiresOn}
			</div>
		);
	}
	return (
		<>
			{hasExpiry && (
				<>
					<CalendarClock size={14} /> Expires on <Minus size={12} />
				</>
			)}
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				{expiresOn}
			</Typography>
		</>
	);
}

export default KeyExpiry;
