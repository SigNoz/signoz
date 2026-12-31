import { Button } from '@signozhq/ui/button';

import styles from './ConnectConnectorDialogFooter.module.scss';

interface ConnectConnectorDialogFooterProps {
	isSubmitting: boolean;
	canSubmit: boolean;
	onCancel: () => void;
	onSubmit: () => void;
}

export default function ConnectConnectorDialogFooter({
	isSubmitting,
	canSubmit,
	onCancel,
	onSubmit,
}: ConnectConnectorDialogFooterProps): JSX.Element {
	return (
		<div className={styles.footerActions}>
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				disabled={isSubmitting}
				disabledTooltip="Verification in progress"
				testId="connect-connector-cancel"
				onClick={onCancel}
			>
				Cancel
			</Button>
			<Button
				size="sm"
				variant="solid"
				color="primary"
				loading={isSubmitting}
				disabled={!canSubmit}
				disabledTooltip="Fill in all required fields with a valid slug"
				testId="connect-connector-submit"
				onClick={onSubmit}
			>
				Verify &amp; Connect
			</Button>
		</div>
	);
}
