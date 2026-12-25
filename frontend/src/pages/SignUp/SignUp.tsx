import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import signUpApi from 'api/v1/register/post';
import passwordAuthNContext from 'api/v2/sessions/email_password/post';
import afterLogin from 'AppRoutes/utils';
import AuthError from 'components/AuthError/AuthError';
import AuthPageContainer from 'components/AuthPageContainer';
import { useNotifications } from 'hooks/useNotifications';
import { ArrowRight, SolidInfoCircle } from '@signozhq/icons';
import APIError from 'types/api/error';

import tvUrl from '@/assets/svgs/tv.svg';

import styles from './SignUp.module.scss';

import './SignUp.styles.scss';

type FormValues = {
	email: string;
	organizationName: string;
	password: string;
	confirmPassword: string;
	hasOptedUpdates: boolean;
	isAnonymous: boolean;
};

function SignUp(): JSX.Element {
	const [loading, setLoading] = useState(false);
	const [confirmPasswordTouched, setConfirmPasswordTouched] = useState(false);

	const [formError, setFormError] = useState<APIError | null>();

	const { notifications } = useNotifications();
	const {
		register,
		handleSubmit,
		watch,
		clearErrors,
		formState: { errors },
	} = useForm<FormValues>({
		defaultValues: { email: '', password: '', confirmPassword: '' },
		mode: 'onBlur',
		reValidateMode: 'onBlur',
	});

	// Watch form values for reactive validation
	const email = watch('email');
	const password = watch('password');
	const confirmPassword = watch('confirmPassword');

	const signUp = async (values: FormValues): Promise<void> => {
		try {
			const { organizationName, password, email } = values;
			const user = await signUpApi({
				email,
				orgDisplayName: organizationName,
				password,
			});

			const token = await passwordAuthNContext({
				email,
				password,
				orgId: user.data.orgId,
			});

			await afterLogin(token.data.accessToken, token.data.refreshToken);
		} catch (error) {
			setFormError(error as APIError);
		}
	};

	const onSubmit = (values: FormValues): void => {
		(async (): Promise<void> => {
			try {
				setLoading(true);
				setFormError(null);

				await signUp(values);
				logEvent('Account Created Successfully', {
					email: values.email,
				});

				setLoading(false);
			} catch (error) {
				notifications.error({
					message: 'Something went wrong',
				});
				setLoading(false);
			}
		})();
	};

	const isPasswordMismatch =
		Boolean(confirmPassword) && password !== confirmPassword;

	const showPasswordMismatchError = confirmPasswordTouched && isPasswordMismatch;

	const invalidFormReason = useMemo((): string | undefined => {
		if (!email?.trim()) {
			return 'Enter your email first';
		}
		if (!password?.trim()) {
			return 'Enter a password first';
		}
		if (!confirmPassword?.trim()) {
			return 'Confirm your password first';
		}
		if (password !== confirmPassword) {
			return "Passwords don't match";
		}
		return undefined;
	}, [email, password, confirmPassword]);

	return (
		<AuthPageContainer>
			<div className="signup-card">
				<div className="signup-form-header">
					<div className="signup-header-icon">
						<img src={tvUrl} alt="TV" width="32" height="32" />
					</div>
					<Typography
						variant="label"
						size="large"
						weight="bold"
						color="main"
						as="h4"
						textOverflow="wrap"
					>
						Create your account
					</Typography>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						display="inline-block"
						align="center"
						maxWidth={360}
						textOverflow="wrap"
					>
						You&apos;re almost in. Create a password to start monitoring your
						applications with SigNoz.
					</Typography>
				</div>

				<form onSubmit={handleSubmit(onSubmit)} className="signup-form">
					<div className="signup-form-container">
						<div className="signup-form-fields">
							<div className="signup-field-container">
								<label className={styles.label} htmlFor="signupEmail">
									Email address
								</label>
								<Input
									placeholder="e.g. john@signoz.io"
									type="email"
									autoFocus
									required
									id="signupEmail"
									testId="signup-email"
									{...register('email')}
								/>
							</div>

							<div className="signup-field-container">
								<label className={styles.label} htmlFor="currentPassword">
									Set your password
								</label>
								<Input.Password
									required
									id="currentPassword"
									testId="signup-password"
									placeholder="Enter new password"
									disabled={loading}
									disabledTooltip="Creating your account"
									{...register('password', {
										required: 'Please enter password!',
										onChange: () => clearErrors('password'),
									})}
								/>
								{errors.password && (
									<span className="signup-field-error" role="alert">
										{errors.password.message}
									</span>
								)}
							</div>

							<div className="signup-field-container">
								<label className={styles.label} htmlFor="confirmPassword">
									Confirm your new password
								</label>
								<Input.Password
									required
									id="confirmPassword"
									testId="signup-confirm-password"
									placeholder="Confirm your new password"
									disabled={loading}
									disabledTooltip="Creating your account"
									status={showPasswordMismatchError ? 'danger' : undefined}
									{...register('confirmPassword', {
										required: 'Please enter confirm password!',
										onChange: () => clearErrors('confirmPassword'),
										onBlur: () => setConfirmPasswordTouched(true),
									})}
								/>
								{(showPasswordMismatchError || errors.confirmPassword) && (
									<span className="signup-field-error" role="alert">
										{showPasswordMismatchError
											? "Passwords don't match. Please try again."
											: errors.confirmPassword?.message}
									</span>
								)}
							</div>
						</div>
					</div>

					<div className="signup-info-callout">
						<Callout color="primary" size="sm" icon={<SolidInfoCircle />}>
							This will create an admin account. If you are not an admin, please ask
							your admin for an invite link
						</Callout>
					</div>

					{formError && <AuthError error={formError} />}

					<div className="signup-form-actions">
						<Button
							disabledTooltip={invalidFormReason}
							size="md"
							variant="solid"
							color="primary"
							type="submit"
							data-attr="signup"
							testId="signup-submit"
							disabled={!!invalidFormReason}
							loading={loading}
							width="100%"
							suffix={<ArrowRight size={16} />}
						>
							Access My Workspace
						</Button>
					</div>
				</form>
			</div>
		</AuthPageContainer>
	);
}

export default SignUp;
