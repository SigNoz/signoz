import { useEffect, useRef, useState } from 'react';
import { Color } from '@signozhq/design-tokens';
import { CircleCheck, LoaderCircle } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';
import { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import { AxiosError } from 'axios';
import LaunchChatSupport from 'components/LaunchChatSupport/LaunchChatSupport';

interface CustomDomainEditModalProps {
	isOpen: boolean;
	onClose: () => void;
	customDomainSubdomain?: string;
	dnsSuffix: string;
	isLoading: boolean;
	updateDomainError: AxiosError<RenderErrorResponseDTO> | null;
	onClearError: () => void;
	onSubmit: (subdomain: string) => void;
}

// eslint-disable-next-line sonarjs/cognitive-complexity
export default function CustomDomainEditModal({
	isOpen,
	onClose,
	customDomainSubdomain,
	dnsSuffix,
	isLoading,
	updateDomainError,
	onClearError,
	onSubmit,
}: CustomDomainEditModalProps): JSX.Element {
	const initialSubdomain = customDomainSubdomain ?? '';
	const [value, setValue] = useState(initialSubdomain);
	const [validationError, setValidationError] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (isOpen) {
			setValue(initialSubdomain);
		}
	}, [isOpen, initialSubdomain]);

	const handleClose = (): void => {
		setValidationError(null);
		onClearError();
		onClose();
	};

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
		setValue(e.target.value);
		setValidationError(null);
		onClearError();
	};

	const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
		if (e.key === 'Enter') {
			handleSubmit();
		}
	};

	const handleSubmit = (): void => {
		if (value === initialSubdomain) {
			setValidationError('Input is unchanged');
			return;
		}

		if (!value) {
			setValidationError('This field is required');
			return;
		}
		if (value.length < 3) {
			setValidationError('Minimum 3 characters required');
			return;
		}
		onSubmit(value);
	};

	const is409 = updateDomainError?.status === 409;

	const apiErrorMessage =
		(updateDomainError?.response?.data as RenderErrorResponseDTO)?.error
			?.message ?? null;

	const errorMessage =
		validationError ??
		(is409
			? (apiErrorMessage ??
				"You've already updated the custom domain once today. Please contact support.")
			: apiErrorMessage);

	const hasError = Boolean(errorMessage);

	// On error the field's own `status` draws the trailing icon, so the prefix only
	// carries the in-progress and valid states.
	const statusIcon = ((): JSX.Element | null => {
		if (isLoading) {
			return (
				<LoaderCircle
					size={16}
					className="animate-spin edit-modal-status-icon"
					data-testid="workspace-url-loading-icon"
				/>
			);
		}

		if (hasError) {
			return null;
		}

		return value && value.length >= 3 ? (
			<CircleCheck size={16} color={Color.BG_FOREST_500} />
		) : null;
	})();

	return (
		<Dialog
			title="Edit Workspace Link"
			open={isOpen}
			onClose={handleClose}
			width="base"
			initialFocus={inputRef}
			footerSuffix={
				<div className="edit-modal-footer">
					{is409 ? (
						<LaunchChatSupport
							attributes={{ screen: 'Custom Domain Settings' }}
							eventName="Custom Domain Settings: Facing Issues Updating Custom Domain"
							message="Hi Team, I need help with updating custom domain"
							buttonText="Contact Support"
							isMainAction
						/>
					) : (
						<Button
							testId="workspace-url-apply"
							disabledTooltip="Change the workspace URL first"
							variant="solid"
							size="md"
							color="primary"
							width="100%"
							onClick={handleSubmit}
							disabled={value === initialSubdomain}
							loading={isLoading}
						>
							Apply Changes
						</Button>
					)}
				</div>
			}
		>
			<div className="edit-workspace-modal-content">
				<p className="edit-modal-description">
					Enter your preferred subdomain to create a unique URL for your team. Need
					help?{' '}
					<a
						href="https://signoz.io/support"
						target="_blank"
						rel="noreferrer"
						className="edit-modal-link"
					>
						Contact support.
					</a>
				</p>

				<div className="edit-modal-field">
					<label
						htmlFor="workspace-url-input"
						className={`edit-modal-label${
							hasError ? ' edit-modal-label--error' : ''
						}`}
					>
						Workspace URL
					</label>

					<Input
						id="workspace-url-input"
						ref={inputRef}
						testId="workspace-url-input"
						aria-describedby="workspace-url-helper"
						value={value}
						onChange={handleChange}
						onKeyDown={handleKeyDown}
						status={hasError ? 'danger' : undefined}
						prefix={statusIcon}
						suffix={<span className="edit-modal-input-suffix">{dnsSuffix}</span>}
					/>

					<span
						id="workspace-url-helper"
						className={`edit-modal-helper${
							hasError ? ' edit-modal-helper--error' : ''
						}`}
					>
						{hasError
							? errorMessage
							: "To help you easily explore SigNoz, we've selected a tenant sub domain name for you."}
					</span>
				</div>

				<div className="edit-modal-note">
					<span className="edit-modal-note-emoji">🚧</span>
					<span className="edit-modal-note-text">
						Note that your previous URL still remains accessible. Your access
						credentials for the new URL remain the same.
					</span>
				</div>
			</div>
		</Dialog>
	);
}
