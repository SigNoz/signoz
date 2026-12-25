import { useMemo, useState } from 'react';
import cx from 'classnames';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-use';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Form, Input as AntdInput } from 'antd';
import { Typography } from '@signozhq/ui/typography';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import { useResetPassword } from 'api/generated/services/users';
import AuthError from 'components/AuthError/AuthError';
import AuthPageContainer from 'components/AuthPageContainer';
import ROUTES from 'constants/routes';
import { useNotifications } from 'hooks/useNotifications';
import { navigate } from 'lib/router/navigation';
import { ArrowRight, CircleAlert, KeyRound } from '@signozhq/icons';
import signUpStyles from 'pages/SignUp/SignUp.module.scss';

import styles from './ResetPassword.module.scss';

import './ResetPassword.styles.scss';

type FormValues = { password: string; confirmPassword: string };

function ResetPassword({ version }: ResetPasswordProps): JSX.Element {
	const [confirmPasswordTouched, setConfirmPasswordTouched] = useState(false);
	const { t } = useTranslation(['common']);
	const { search } = useLocation();
	const params = new URLSearchParams(search);
	const token = params.get('token');
	const { notifications } = useNotifications();

	const {
		mutate: resetPassword,
		isPending: isLoading,
		error: mutationError,
		reset: resetMutation,
	} = useResetPassword();

	const errorMessage = useMemo(
		() => convertToApiError(mutationError),
		[mutationError],
	);

	const [form] = Form.useForm<FormValues>();
	const password = Form.useWatch('password', form);
	const confirmPassword = Form.useWatch('confirmPassword', form);

	const isPasswordMismatch =
		Boolean(confirmPassword) && password !== confirmPassword;
	const showPasswordMismatchError = confirmPasswordTouched && isPasswordMismatch;
	const isValidPassword =
		Boolean(password?.trim()) &&
		Boolean(confirmPassword?.trim()) &&
		password === confirmPassword;

	const handleValuesChange = (): void => {
		if (mutationError) {
			resetMutation();
		}
	};

	const handleSubmit = (): void => {
		if (!token) {
			return;
		}

		resetPassword(
			{ data: { password: form.getFieldValue('password'), token } },
			{
				onSuccess: (): void => {
					notifications.success({
						message: t('success', {
							ns: 'common',
						}),
					});
					navigate(ROUTES.LOGIN);
				},
			},
		);
	};

	return (
		<AuthPageContainer>
			<div className="reset-password-card">
				<div className="reset-password-header">
					<div className="reset-password-header-icon">
						<KeyRound size={32} />
					</div>
					<Typography
						variant="label"
						size="large"
						weight="bold"
						color="main"
						as="h4"
						textOverflow="wrap"
					>
						Reset Your Password
					</Typography>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						display="inline-block"
						align="center"
						textOverflow="wrap"
					>
						Monitor your applications. Find what is causing issues.
					</Typography>
					{version && (
						<div className="reset-password-version-badge">SigNoz {version}</div>
					)}
				</div>

				<Form
					form={form}
					onFinish={handleSubmit}
					onValuesChange={handleValuesChange}
					className={cx(styles.form, 'reset-password-form')}
				>
					<div className="reset-password-form-container">
						<div className="reset-password-form-fields">
							<div className="reset-password-field-container">
								<label className={signUpStyles.label} htmlFor="password">
									New Password
								</label>
								<Form.Item
									name="password"
									validateTrigger="onBlur"
									rules={[{ required: true, message: 'Please enter password!' }]}
								>
									<AntdInput.Password
										tabIndex={0}
										id="password"
										data-testid="password"
										placeholder="Enter new password"
										className="reset-password-form-input"
									/>
								</Form.Item>
							</div>

							<div className="reset-password-field-container">
								<label className={signUpStyles.label} htmlFor="confirmPassword">
									Confirm New Password
								</label>
								<Form.Item
									name="confirmPassword"
									validateTrigger="onBlur"
									rules={[{ required: true, message: 'Please enter confirm password!' }]}
								>
									<AntdInput.Password
										onBlur={(): void => setConfirmPasswordTouched(true)}
										id="confirmPassword"
										data-testid="confirmPassword"
										placeholder="Confirm your new password"
										className="reset-password-form-input"
									/>
								</Form.Item>
							</div>
						</div>
					</div>

					{showPasswordMismatchError && (
						<div className="reset-password-error-callout">
							<Callout color="danger" size="sm" icon={<CircleAlert />}>
								Passwords don&apos;t match. Please try again.
							</Callout>
						</div>
					)}

					{errorMessage && !showPasswordMismatchError && (
						<AuthError error={errorMessage} />
					)}

					<div className="reset-password-form-actions">
						<Button
							size="md"
							variant="solid"
							color="primary"
							type="submit"
							data-attr="reset-password"
							testId="reset-password-submit"
							loading={isLoading}
							disabled={!isValidPassword}
							disabledTooltip="Enter matching passwords in both fields"
							width="100%"
							suffix={<ArrowRight size={16} />}
						>
							Reset Password
						</Button>
					</div>
				</Form>
			</div>
		</AuthPageContainer>
	);
}

interface ResetPasswordProps {
	version: string;
}

export default ResetPassword;
