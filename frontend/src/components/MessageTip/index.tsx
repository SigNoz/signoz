import { ReactNode } from 'react';
import { Alert } from 'antd';

import styles from './MessageTip.module.scss';

interface MessageTipProps {
	show?: boolean;
	message: ReactNode | string;
	action: ReactNode | undefined;
}

function MessageTip({
	show,
	message,
	action,
}: MessageTipProps): JSX.Element | null {
	if (!show) {
		return null;
	}

	return (
		<Alert
			className={styles.alert}
			showIcon
			description={message}
			type="info"
			action={action}
		/>
	);
}

MessageTip.defaultProps = {
	show: false,
};

export default MessageTip;
