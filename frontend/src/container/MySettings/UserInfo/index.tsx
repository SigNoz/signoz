import { useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import { ErrorResponseHandlerV2 } from 'api/ErrorResponseHandlerV2';
import {
	updateMyPassword,
	useUpdateMyUserV2,
} from 'api/generated/services/users';
import { toast } from '@signozhq/ui/toast';
import { Check, FileTerminal, Mail } from '@signozhq/icons';
import { useAppContext } from 'providers/App/App';
import { useErrorModal } from 'providers/ErrorModalProvider';
import APIError from 'types/api/error';
import { ErrorV2Resp } from 'types/api';
import { AxiosError } from 'axios';
import { hashPassword } from 'utils/hashPassword';
import {
	isPasswordComplex,
	PASSWORD_POLICY_MESSAGE,
} from 'utils/passwordPolicy';

import '../MySettings.styles.scss';
import './UserInfo.styles.scss';

function UserInfo(): JSX.Element {
	const { user, org, updateUser } = useAppContext();

	const { showErrorModal } = useErrorModal();
	const { mutateAsync: updateMyUser } = useUpdateMyUserV2();

	const [currentPassword, setCurrentPassword] = useState<string>('');
	const [updatePassword, setUpdatePassword] = useState<string>('');
	const [isLoading, setIsLoading] = useState<boolean>(false);

	const [changedName, setChangedName] = useState<string>(
		user?.displayName || '',
	);

	const [isUpdateNameModalOpen, setIsUpdateNameModalOpen] =
		useState<boolean>(false);
	const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] =
		useState<boolean>(false);

	const defaultPlaceHolder = '*************';

	if (!user) {
		return <div />;
	}

	const hideUpdateNameModal = (): void => {
		setIsUpdateNameModalOpen(false);
	};

	const hideResetPasswordModal = (): void => {
		setIsResetPasswordModalOpen(false);
		setCurrentPassword('');
		setUpdatePassword('');
	};

	const onChangePasswordClickHandler = async (): Promise<void> => {
		if (!isPasswordComplex(updatePassword)) {
			toast.error('Weak password', {
				description: PASSWORD_POLICY_MESSAGE,
			});
			return;
		}

		try {
			setIsLoading(true);

			const [hashedOldPassword, hashedNewPassword] = await Promise.all([
				hashPassword(currentPassword),
				hashPassword(updatePassword),
			]);

			await updateMyPassword({
				newPassword: hashedNewPassword,
				oldPassword: hashedOldPassword,
			});
			toast.success('Password updated successfully');
			hideResetPasswordModal();
			setIsLoading(false);
		} catch (error) {
			setIsLoading(false);
			try {
				ErrorResponseHandlerV2(error as AxiosError<ErrorV2Resp>);
			} catch (apiError) {
				showErrorModal(apiError as APIError);
			}
		}
	};

	const passwordsMatch =
		currentPassword.length > 0 &&
		updatePassword.length > 0 &&
		currentPassword === updatePassword;

	const isPasswordMissing =
		currentPassword.length === 0 || updatePassword.length === 0;

	const isResetPasswordDisabled =
		isLoading || isPasswordMissing || passwordsMatch;

	const onSaveHandler = async (): Promise<void> => {
		void logEvent('Account Settings: Name Updated', {
			name: changedName,
		});
		void logEvent(
			'Account Settings: Name Updated',
			{
				name: changedName,
			},
			'identify',
		);
		try {
			setIsLoading(true);
			await updateMyUser({ data: { displayName: changedName } });

			toast.success('Name updated successfully');
			updateUser({
				...user,
				displayName: changedName,
			});
			setIsLoading(false);
			hideUpdateNameModal();
		} catch (error) {
			try {
				ErrorResponseHandlerV2(error as AxiosError<ErrorV2Resp>);
			} catch (apiError) {
				showErrorModal(apiError as APIError);
			}
		}
		setIsLoading(false);
	};

	if (!user || !org) {
		return <div />;
	}

	return (
		<div className="user-info-card">
			<div className="user-info">
				<div className="user-name" data-testid="user-info-name">
					{user.displayName}
				</div>

				<div className="user-info-subsection">
					<div className="user-email" data-testid="user-info-email">
						<Mail size={16} /> {user.email}
					</div>
				</div>
			</div>

			<div className="user-info-update-section">
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					prefix={<FileTerminal size={16} />}
					onClick={(): void => setIsUpdateNameModalOpen(true)}
					testId="update-name-open-btn"
				>
					Update name
				</Button>

				<Button
					variant="outlined"
					color="secondary"
					size="md"
					prefix={<FileTerminal size={16} />}
					onClick={(): void => setIsResetPasswordModalOpen(true)}
					testId="reset-password-open-btn"
				>
					Reset password
				</Button>
			</div>

			<Dialog
				title="Update name"
				width="narrow"
				open={isUpdateNameModalOpen}
				onClose={hideUpdateNameModal}
				testId="update-name-modal"
				footerSuffix={
					<Button
						variant="solid"
						color="primary"
						size="md"
						prefix={<Check size={16} />}
						onClick={onSaveHandler}
						loading={isLoading}
						testId="update-name-btn"
					>
						Update name
					</Button>
				}
			>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					Name
				</Typography>
				<div className="update-name-input">
					<Input
						placeholder="e.g. John Doe"
						testId="update-name-input"
						value={changedName}
						disabled={isLoading}
						disabledTooltip={undefined}
						onChange={(e): void => setChangedName(e.target.value)}
						onKeyDown={(e): void => {
							if (e.key === 'Enter') {
								void onSaveHandler();
							}
						}}
					/>
				</div>
			</Dialog>

			<Dialog
				title="Reset password"
				width="narrow"
				open={isResetPasswordModalOpen}
				onClose={hideResetPasswordModal}
				testId="reset-password-modal"
				footerSuffix={
					<Button
						variant="solid"
						color="primary"
						size="md"
						prefix={<Check size={16} />}
						onClick={onChangePasswordClickHandler}
						loading={isLoading}
						disabled={isResetPasswordDisabled}
						disabledTooltip={
							isPasswordMissing && !isLoading
								? 'Enter your current and new password'
								: undefined
						}
						testId="reset-password-btn"
					>
						Reset password
					</Button>
				}
			>
				<div className="reset-password-container">
					<div className="current-password-input">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							Current password
						</Typography>
						<Input.Password
							testId="current-password-textbox"
							disabled={isLoading}
							disabledTooltip={undefined}
							placeholder={defaultPlaceHolder}
							onChange={(event): void => {
								setCurrentPassword(event.target.value);
							}}
							value={currentPassword}
							autoComplete="off"
							onKeyDown={(e): void => {
								if (e.key === 'Enter' && !isResetPasswordDisabled) {
									void onChangePasswordClickHandler();
								}
							}}
						/>
					</div>

					<div className="new-password-input">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							New password
						</Typography>
						<Input.Password
							testId="new-password-textbox"
							disabled={isLoading}
							disabledTooltip={undefined}
							placeholder={defaultPlaceHolder}
							onChange={(event): void => {
								const updatedValue = event.target.value;
								setUpdatePassword(updatedValue);
							}}
							value={updatePassword}
							autoComplete="off"
							status={passwordsMatch ? 'danger' : undefined}
							onKeyDown={(e): void => {
								if (e.key === 'Enter' && !isResetPasswordDisabled) {
									void onChangePasswordClickHandler();
								}
							}}
						/>
						{passwordsMatch && (
							<span className="password-error-text">
								New password must be different from current password
							</span>
						)}
					</div>
				</div>
			</Dialog>
		</div>
	);
}

export default UserInfo;
