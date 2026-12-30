import { ReactNode } from 'react';
import { Drawer, type DrawerWidthType } from '@signozhq/ui/drawer';

interface DetailsPanelDrawerProps {
	isOpen: boolean;
	onClose: () => void;
	title: string;
	children: ReactNode;
	headerSuffix?: ReactNode;
	loading?: boolean;
	testId?: string;
	width?: DrawerWidthType;
}

function DetailsPanelDrawer({
	isOpen,
	onClose,
	title,
	children,
	headerSuffix,
	loading = false,
	testId,
	width = 'extra-wide',
}: DetailsPanelDrawerProps): JSX.Element {
	return (
		<Drawer
			type="inspector"
			stack="overlay"
			open={isOpen}
			onClose={onClose}
			title={title}
			width={width}
			closePosition="start"
			headerSuffix={headerSuffix}
			loading={loading}
			testId={testId}
		>
			{children}
		</Drawer>
	);
}

export default DetailsPanelDrawer;
