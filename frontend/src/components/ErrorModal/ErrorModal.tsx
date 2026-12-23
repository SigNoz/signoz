import React from 'react';
import { Dialog } from '@signozhq/ui/dialog';
import { CircleAlert } from '@signozhq/icons';
import KeyValueLabel from 'periscope/components/KeyValueLabel';
import { useAppContext } from 'providers/App/App';
import APIError from 'types/api/error';

import ErrorContent from './components/ErrorContent';

import './ErrorModal.styles.scss';
import { Badge } from '@signozhq/ui/badge';

type Props = {
	error: APIError;
	triggerComponent?: React.ReactElement;
	onClose?: () => void;
	open?: boolean;
};

function ErrorModal({
	open,
	error,
	triggerComponent,
	onClose,
}: Props): JSX.Element {
	const [visible, setVisible] = React.useState(open);

	const handleClose = (): void => {
		setVisible(false);
		onClose?.();
	};

	const { versionData } = useAppContext();

	const versionDataPayload = versionData;

	return (
		<>
			{!triggerComponent ? (
				<span
					className="error-modal__trigger"
					role="button"
					tabIndex={0}
					onClick={(): void => setVisible(true)}
					onKeyDown={undefined}
				>
					<Badge
						variant="solid"
						color="danger"
						textTransform="uppercase"
						prefix={<CircleAlert size={14} />}
					>
						error
					</Badge>
				</span>
			) : (
				React.cloneElement(triggerComponent, {
					onClick: () => setVisible(true),
				})
			)}

			<Dialog
				open={Boolean(visible)}
				title="Error"
				onClose={handleClose}
				testId="error-modal"
			>
				{versionDataPayload && (
					<div className="error-modal__version">
						<KeyValueLabel
							badgeKey={versionDataPayload.ee === 'Y' ? 'ENTERPRISE' : 'COMMUNITY'}
							badgeValue={versionDataPayload.version}
						/>
					</div>
				)}
				<ErrorContent error={error} />
			</Dialog>
		</>
	);
}

ErrorModal.defaultProps = {
	onClose: undefined,
	triggerComponent: null,
	open: false,
};

export default ErrorModal;
