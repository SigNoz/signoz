import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { Typography } from '@signozhq/ui/typography';
import getVersion from 'api/v1/version/get';
import get from 'api/v2/sessions/context/get';
import post from 'api/v2/sessions/email_password/post';
import afterLogin from 'AppRoutes/utils';
import AuthError from 'components/AuthError/AuthError';
import ROUTES from 'constants/routes';
import useUrlQuery from 'hooks/useUrlQuery';
import { navigate } from 'lib/router/navigation';
import { ArrowRight } from '@signozhq/icons';
import { ErrorV2 } from 'types/api';
import APIError from 'types/api/error';
import { SessionsContext } from 'types/api/v2/sessions/context/get';

import tvUrl from '@/assets/svgs/tv.svg';

import styles from './Login.module.scss';

import './Login.styles.scss';

function parseErrors(errors: string): { message: string }[] {
	try {
		const parsedErrors = JSON.parse(errors);
		return parsedErrors.map((error: { message: string }) => ({
			message: error.message,
		}));
	} catch (e) {
		console.error('Failed to parse errors:', e);
		return [];
	}
}

type FormValues = {
	email: string;
	password: string;
	orgId: string;
};

const ENTER_VALID_EMAIL = 'Enter a valid email address';

// eslint-disable-next-line sonarjs/cognitive-complexity
function Login(): JSX.Element {
	const urlQueryParams = useUrlQuery();
	// override for callbackAuthN in case of some misconfiguration
	const isPasswordAuthNEnabled = (urlQueryParams.get('password') || 'N') === 'Y';

	// callbackAuthN handling
	const accessToken = urlQueryParams.get('accessToken') || '';
	const refreshToken = urlQueryParams.get('refreshToken') || '';

	// callbackAuthN error handling
	const callbackAuthError = urlQueryParams.get('callbackauthnerr') || '';
	const callbackAuthErrorCode = urlQueryParams.get('code') || '';
	const callbackAuthErrorMessage = urlQueryParams.get('message') || '';
	const callbackAuthErrorURL = urlQueryParams.get('url') || '';
	const callbackAuthErrorAdditional = urlQueryParams.get('errors') || '';

	const [sessionsContext, setSessionsContext] = useState<SessionsContext>();
	const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
	const [sessionsOrgId, setSessionsOrgId] = useState<string>('');
	const [sessionsContextLoading, setIsLoadingSessionsContext] =
		useState<boolean>(false);
	const { register, handleSubmit, getValues, setValue, watch } =
		useForm<FormValues>({
			defaultValues: { email: '', password: '', orgId: '' },
		});
	const [errorMessage, setErrorMessage] = useState<APIError>();

	// Watch form values for validation
	const email = watch('email');
	const password = watch('password');
	const orgId = watch('orgId');

	// setupCompleted information to route to signup page in case setup is incomplete
	const {
		data: versionData,
		isLoading: versionLoading,
		error: versionError,
	} = useQuery({
		queryFn: getVersion,
		queryKey: ['api/v1/version/get'],
		enabled: true,
	});

	// in case of error do not route to signup page as it may lead to double registration
	useEffect(() => {
		if (
			versionData &&
			!versionLoading &&
			!versionError &&
			!versionData.data.setupCompleted
		) {
			navigate(ROUTES.SIGN_UP);
		}
	}, [versionData, versionLoading, versionError]);

	// fetch the sessions context post user entering the email
	const onNextHandler = async (): Promise<void> => {
		const email = getValues('email');
		setIsLoadingSessionsContext(true);
		setErrorMessage(undefined);

		try {
			const sessionsContextResponse = await get({
				email,
				ref: window.location.href,
			});

			setSessionsContext(sessionsContextResponse.data);
			if (sessionsContextResponse.data.orgs.length === 1) {
				setSessionsOrgId(sessionsContextResponse.data.orgs[0].id);
			}
		} catch (error) {
			setErrorMessage(error as APIError);
		}
		setIsLoadingSessionsContext(false);
	};

	// post selection of email and session org decide on the authN mechanism to use
	const isPasswordAuthN = useMemo((): boolean => {
		if (!sessionsContext) {
			return false;
		}

		if (!sessionsOrgId) {
			return false;
		}

		let isPasswordAuthN = false;
		sessionsContext.orgs.forEach((orgSession) => {
			if (
				orgSession.id === sessionsOrgId &&
				orgSession.authNSupport?.password?.length > 0
			) {
				isPasswordAuthN = true;
			}
		});

		return isPasswordAuthN || isPasswordAuthNEnabled;
	}, [sessionsContext, sessionsOrgId, isPasswordAuthNEnabled]);

	const callbackAuthNUrl = useMemo((): string | undefined => {
		if (!sessionsContext) {
			return undefined;
		}

		if (!sessionsOrgId) {
			return undefined;
		}

		let callbackUrl: string | undefined;
		sessionsContext.orgs.forEach((orgSession) => {
			if (
				orgSession.id === sessionsOrgId &&
				orgSession.authNSupport?.callback?.length > 0
			) {
				callbackUrl = orgSession.authNSupport.callback[0].url;
			}
		});

		return callbackUrl;
	}, [sessionsContext, sessionsOrgId]);

	const isCallbackAuthN =
		callbackAuthNUrl !== undefined && !isPasswordAuthNEnabled;

	const sessionsOrgWarning = useMemo((): ErrorV2 | null => {
		if (!sessionsContext) {
			return null;
		}

		if (!sessionsOrgId) {
			return null;
		}

		let sessionsOrgWarning;
		sessionsContext.orgs.forEach((orgSession) => {
			if (orgSession.id === sessionsOrgId && orgSession.warning) {
				sessionsOrgWarning = orgSession.warning;
			}
		});

		return sessionsOrgWarning || null;
	}, [sessionsContext, sessionsOrgId]);

	// once the callback authN redirects to the login screen with access_token and refresh_token navigate them to homepage
	useEffect(() => {
		if (accessToken && refreshToken) {
			afterLogin(accessToken, refreshToken);
		}
	}, [accessToken, refreshToken]);

	const onSubmitHandler: () => Promise<void> = async () => {
		setIsSubmitting(true);
		setErrorMessage(undefined);

		try {
			if (isPasswordAuthN) {
				const email = getValues('email');

				const password = getValues('password');

				const createSessionEmailPasswordResponse = await post({
					email,
					password,
					orgId: sessionsOrgId,
				});

				afterLogin(
					createSessionEmailPasswordResponse.data.accessToken,
					createSessionEmailPasswordResponse.data.refreshToken,
				);
			}
			if (isCallbackAuthN && callbackAuthNUrl !== undefined) {
				// oxlint-disable-next-line signoz/no-raw-absolute-path
				window.location.href = callbackAuthNUrl;
			}
		} catch (error) {
			setErrorMessage(error as APIError);
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleForgotPasswordClick = useCallback((): void => {
		const email = getValues('email');

		if (!email || !sessionsContext || !sessionsContext?.orgs?.length) {
			return;
		}

		navigate(ROUTES.FORGOT_PASSWORD, {
			state: {
				email,
				orgId: sessionsOrgId,
				orgs: sessionsContext.orgs,
			},
		});
	}, [getValues, sessionsContext, sessionsOrgId]);

	useEffect(() => {
		if (callbackAuthError) {
			setErrorMessage(
				new APIError({
					httpStatusCode: 500,
					error: {
						code: callbackAuthErrorCode,
						message: callbackAuthErrorMessage,
						url: callbackAuthErrorURL,
						errors: parseErrors(callbackAuthErrorAdditional),
					},
				}),
			);
		}
	}, [
		callbackAuthError,
		callbackAuthErrorAdditional,
		callbackAuthErrorCode,
		callbackAuthErrorMessage,
		callbackAuthErrorURL,
		setErrorMessage,
	]);

	useEffect(() => {
		if (sessionsOrgWarning) {
			setErrorMessage(
				new APIError({
					httpStatusCode: 400,
					error: {
						code: sessionsOrgWarning.code,
						message: sessionsOrgWarning.message,
						url: sessionsOrgWarning.url,
						errors: sessionsOrgWarning.errors,
					},
				}),
			);
		}
	}, [sessionsOrgWarning, setErrorMessage]);

	// Validation helpers
	const isEmailValid = Boolean(
		email?.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
	);

	const isNextLoading = versionLoading || sessionsContextLoading;

	const submitDisabledReason = useMemo((): string | undefined => {
		if (!isEmailValid) {
			return ENTER_VALID_EMAIL;
		}
		const hasMultipleOrgs = (sessionsContext?.orgs.length ?? 0) > 1;
		if (hasMultipleOrgs && !orgId) {
			return 'Select an organization first';
		}
		if (isPasswordAuthN && !password?.trim()) {
			return 'Enter your password first';
		}
		return undefined;
	}, [isEmailValid, sessionsContext, orgId, isPasswordAuthN, password]);

	return (
		<div className="login-form-container">
			<form className={styles.form} onSubmit={handleSubmit(onSubmitHandler)}>
				<div className="login-form-header">
					<div className="login-form-emoji">
						<img src={tvUrl} alt="TV" width="32" height="32" />
					</div>
					<Typography
						variant="label"
						size="large"
						weight="bold"
						color="main"
						as="h4"
						align="center"
						textOverflow="wrap"
					>
						Sign in to your workspace
					</Typography>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						display="inline-block"
						align="center"
						maxWidth={317}
						textOverflow="wrap"
					>
						Sign in to monitor, trace, and troubleshoot your applications
						effortlessly.
					</Typography>
				</div>

				<div className="login-form-card">
					<div className={styles.parentContainer}>
						<label className={styles.label} htmlFor="signupEmail">
							Email address
						</label>
						<Input
							type="email"
							id="email"
							testId="email"
							required
							placeholder="e.g. john@signoz.io"
							disabled={versionLoading}
							disabledTooltip={undefined}
							onKeyDown={(event): void => {
								if (event.key === 'Enter') {
									void onNextHandler();
								}
							}}
							{...register('email')}
						/>
					</div>

					{sessionsContext && sessionsContext.orgs.length > 1 && (
						<div className={styles.parentContainer}>
							<label className={styles.label} htmlFor="orgId">
								Organization Name
							</label>
							<Select
								id="orgId"
								testId="orgId"
								nullable
								width="100%"
								placeholder="Select your organization"
								items={sessionsContext.orgs.map((org) => ({
									type: SelectItemKind.Item,
									value: org.id,
									label: org.name || 'default',
								}))}
								value={orgId || null}
								onChange={(value): void => {
									if (value === null) {
										return;
									}
									setValue('orgId', value);
									setSessionsOrgId(value);
								}}
							/>
						</div>
					)}

					{sessionsContext && isPasswordAuthN && (
						<div className={styles.parentContainer}>
							<div className="password-label-container">
								<label className={styles.label} htmlFor="Password">
									Password
								</label>
								<Button
									variant="link"
									color="secondary"
									size="md"
									onClick={(event): void => {
										event.preventDefault();
										handleForgotPasswordClick();
									}}
								>
									Forgot password?
								</Button>
							</div>
							<Input.Password
								required
								placeholder="Enter password"
								id="currentPassword"
								testId="password"
								disabled={isSubmitting}
								disabledTooltip="Signing you in"
								{...register('password')}
							/>
						</div>
					)}
				</div>

				{errorMessage && <AuthError error={errorMessage} />}

				<div className="login-form-actions">
					{!sessionsContext && (
						<Button
							size="md"
							color="primary"
							loading={isNextLoading}
							disabled={!isEmailValid}
							disabledTooltip={ENTER_VALID_EMAIL}
							variant="solid"
							onClick={onNextHandler}
							testId="initiate_login"
							width="100%"
							suffix={<ArrowRight />}
						>
							Next
						</Button>
					)}

					{sessionsContext && isCallbackAuthN && (
						<Button
							size="md"
							loading={isSubmitting}
							disabled={!!submitDisabledReason}
							disabledTooltip={submitDisabledReason}
							variant="solid"
							type="submit"
							color="primary"
							testId="callback_authn_submit"
							data-attr="signup"
							width="100%"
							suffix={<ArrowRight />}
						>
							Sign in with SSO
						</Button>
					)}

					{sessionsContext && isPasswordAuthN && (
						<Button
							size="md"
							loading={isSubmitting}
							disabled={!!submitDisabledReason}
							disabledTooltip={submitDisabledReason}
							variant="solid"
							color="primary"
							testId="password_authn_submit"
							type="submit"
							data-attr="signup"
							width="100%"
							suffix={<ArrowRight />}
						>
							Sign in with Password
						</Button>
					)}
				</div>
			</form>
		</div>
	);
}

export default Login;
