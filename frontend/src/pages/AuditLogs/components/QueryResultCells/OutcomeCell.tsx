import { Badge } from '@signozhq/ui/badge';

import { AuditOutcome } from '../../types';
import { EMPTY_VALUE } from '../../utils';

interface OutcomeCellProps {
	outcome: string;
}

export function OutcomeCell({ outcome }: OutcomeCellProps): JSX.Element {
	if (outcome === EMPTY_VALUE) {
		return <span>{EMPTY_VALUE}</span>;
	}

	return (
		<Badge
			variant="outlined"
			color={outcome === AuditOutcome.SUCCESS ? 'success' : 'danger'}
			testId="audit-logs-outcome"
		>
			{outcome}
		</Badge>
	);
}
