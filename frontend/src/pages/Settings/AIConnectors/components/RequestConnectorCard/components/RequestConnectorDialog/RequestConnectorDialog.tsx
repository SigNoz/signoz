import { useState } from 'react';
import { Check } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';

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
	const { mutate: requestConnector, isLoading: isSubmitting } =
		useRequestConnector();
	const canSubmit = connector.trim().length > 0 && !isSubmitting;

	const close = (): void => {
		setConnector('');
		onClose();
	};

	const handleSubmit = (): void => {
		if (canSubmit) {
			requestConnector(connector, { onSuccess: close });
		}
	};

	const submitOnEnter = (e: React.KeyboardEvent<HTMLInputElement>): void => {
		if (e.key === 'Enter') {
			handleSubmit();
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
						handleSubmit();
					}}
				>
					Send request
				</Button>
			}
		>
			<div className={styles.form}>
				<div className={styles.field}>
					<Typography
						as="label"
						htmlFor="request-connector-name"
						variant="label"
						size="base"
						weight="medium"
						color="main"
						textOverflow="wrap"
					>
						Which tool should Noz connect to?
					</Typography>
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
