import { memo, PropsWithChildren, ReactElement } from 'react';
import { Drawer } from '@signozhq/ui/drawer';
import OverlayScrollbar from 'components/OverlayScrollbar/OverlayScrollbar';

type SettingsDrawerProps = PropsWithChildren<{
	drawerTitle: string;
	isOpen: boolean;
	onClose: () => void;
}>;

function SettingsDrawer({
	children,
	drawerTitle,
	isOpen,
	onClose,
}: SettingsDrawerProps): JSX.Element {
	return (
		<Drawer
			type="task"
			stack="overlay"
			title={drawerTitle}
			width="entity"
			onClose={onClose}
			open={isOpen}
		>
			{/* Need to type cast because of OverlayScrollbar type definition. We should be good once we remove it. */}
			<OverlayScrollbar>{children as ReactElement}</OverlayScrollbar>
		</Drawer>
	);
}

export default memo(SettingsDrawer);
