import { useMemo } from 'react';
import { Trash2 } from '@signozhq/icons';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { buildAIConnectorDeletePermission } from 'lib/authz/hooks/useAuthZ/permissions/ai-connector.permissions';

interface DeleteConnectionButtonProps {
	connectionId: string;
	onClick: () => void;
}

export default function DeleteConnectionButton({
	connectionId,
	onClick,
}: DeleteConnectionButtonProps): JSX.Element {
	const checks = useMemo(
		() => [buildAIConnectorDeletePermission(connectionId)],
		[connectionId],
	);

	return (
		<AuthZButton
			checks={checks}
			size="md"
			variant="link"
			color="danger"
			prefix={<Trash2 size={12} />}
			testId="drawer-delete-button"
			onClick={onClick}
		>
			Delete Connection
		</AuthZButton>
	);
}
