import { Badge } from '@signozhq/ui/badge';
import { MemberStatus } from 'container/MembersSettings/utils';

function StatusBadge({ status }: { status: MemberStatus }): JSX.Element {
	if (status === MemberStatus.Active) {
		return (
			<Badge color="success" variant="outlined">
				ACTIVE
			</Badge>
		);
	}
	if (status === MemberStatus.Deleted) {
		return (
			<Badge color="danger" variant="outlined">
				DELETED
			</Badge>
		);
	}

	if (status === MemberStatus.Invited) {
		return (
			<Badge color="warning" variant="outlined">
				INVITED
			</Badge>
		);
	}

	return (
		<Badge variant="solid" color="secondary">
			⎯
		</Badge>
	);
}

export default StatusBadge;
