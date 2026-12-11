import { Button } from '@signozhq/ui/button';

import { CONNECT_DISABLED_TOOLTIP } from 'pages/Settings/AIConnectors/constants';
import styles from './ConnectConnectorDialogFooter.module.scss';

interface ConnectConnectorDialogFooterProps {
	formId: string;
	isSubmitting: boolean;
	canSubmit: boolean;
	onCancel: () => void;
}

export default function ConnectConnectorDialogFooter({
	formId,
	isSubmitting,
	canSubmit,
	onCancel,
}: ConnectConnectorDialogFooterProps): JSX.Element {
	return (
		<div className={styles.footerActions}>
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				disabled={isSubmitting}
				disabledTooltip={CONNECT_DISABLED_TOOLTIP}
				testId="connect-connector-cancel"
				onClick={onCancel}
			>
				Cancel
			</Button>
			<Button
				type="submit"
				form={formId}
				size="sm"
				variant="solid"
				color="primary"
				loading={isSubmitting}
				disabled={!canSubmit}
				disabledTooltip="Fill in all required fields with a valid slug"
				testId="connect-connector-submit"
			>
				Verify &amp; Connect
			</Button>
		</div>
	);
}
