import { useState } from 'react';
import { Check } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';

import { useRequestConnector } from './hooks/useRequestConnector';
import styles from './RequestConnectorDialog.module.scss';

interface RequestConnectorDialogProps {
	open: boolean;
	onClose: () => void;
}

export default function RequestConnectorDialog({
	open,
	onClose,
}: RequestConnectorDialogProps): JSX.Element {
	const [connector, setConnector] = useState('');
	const { isSubmitting, submit } = useRequestConnector();
	const canSubmit = connector.trim().length > 0 && !isSubmitting;

	const close = (): void => {
		setConnector('');
		onClose();
	};

	const handleSubmit = async (): Promise<void> => {
		if (canSubmit && (await submit(connector))) {
			close();
		}
	};

	const submitOnEnter = (e: React.KeyboardEvent<HTMLInputElement>): void => {
		if (e.key === 'Enter') {
			void handleSubmit();
		}
	};

	return (
		<Dialog
			open={open}
			onClose={(): void => {
				if (!isSubmitting) {
					close();
				}
			}}
			title="Request a connector"
			width="base"
			testId="request-connector-dialog"
			footerSuffix={
				<Button
					size="sm"
					variant="solid"
					color="primary"
					prefix={<Check size={14} />}
					loading={isSubmitting}
					disabled={!canSubmit}
					disabledTooltip="Enter the tool you want Noz to connect to"
					testId="request-connector-submit"
					onClick={(): void => {
						void handleSubmit();
					}}
				>
					Send request
				</Button>
			}
		>
			<div className={styles.form}>
				<div className={styles.field}>
					<label className={styles.label} htmlFor="request-connector-name">
						Which tool should Noz connect to?
					</label>
					<Input
						id="request-connector-name"
						value={connector}
						placeholder="e.g. Grafana, New Relic, PagerDuty"
						disabled={isSubmitting}
						disabledTooltip="Sending request"
						testId="request-connector-name-input"
						onChange={(e): void => setConnector(e.target.value)}
						onKeyDown={submitOnEnter}
					/>
				</div>
			</div>
		</Dialog>
	);
}
