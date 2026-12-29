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
	loading,
	testId,
	width,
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

DetailsPanelDrawer.defaultProps = {
	headerSuffix: undefined,
	loading: false,
	testId: undefined,
	width: 'extra-wide',
};

export default DetailsPanelDrawer;
