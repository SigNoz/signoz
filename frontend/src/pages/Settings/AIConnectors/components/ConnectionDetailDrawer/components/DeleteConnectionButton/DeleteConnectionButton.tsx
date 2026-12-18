import { Trash2 } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';

interface DeleteConnectionButtonProps {
	onClick: () => void;
}

export default function DeleteConnectionButton({
	onClick,
}: DeleteConnectionButtonProps): JSX.Element {
	return (
		<Button
			size="md"
			variant="link"
			color="danger"
			prefix={<Trash2 size={12} />}
			testId="drawer-delete-button"
			onClick={onClick}
		>
			Delete Connection
		</Button>
	);
}
