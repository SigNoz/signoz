import { ReactElement, ReactNode } from 'react';
import { Dialog } from '@signozhq/ui/dialog';

function CustomModal({
	title,
	children,
	isModalVisible,
	footer,
}: ModalProps): JSX.Element {
	return (
		<Dialog
			title={title}
			open={isModalVisible}
			onClose={(): void => {}}
			footerSuffix={<>{footer}</>}
		>
			{children}
		</Dialog>
	);
}

interface ModalProps {
	isModalVisible: boolean;
	closable?: boolean;
	footer?: ReactNode;
	title: string;
	children: ReactElement;
}

CustomModal.defaultProps = {
	closable: undefined,
	footer: undefined,
};

export default CustomModal;
