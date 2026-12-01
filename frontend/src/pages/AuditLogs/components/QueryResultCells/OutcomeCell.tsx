import { Badge } from '@signozhq/ui/badge';

import { AuditOutcome } from '../../types';

interface OutcomeCellProps {
	outcome: AuditOutcome;
}

export function OutcomeCell({ outcome }: OutcomeCellProps): JSX.Element {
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
