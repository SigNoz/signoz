import { useCallback, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ArrowLeft, ArrowRight } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import { ErrorResponseHandlerForGeneratedAPIs } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import { useForgotPassword } from 'api/generated/services/users';
import AuthError from 'components/AuthError/AuthError';
import ROUTES from 'constants/routes';
import { navigate } from 'lib/router/navigation';
import APIError from 'types/api/error';
import { OrgSessionContext } from 'types/api/v2/sessions/context/get';
import { getBaseUrl } from 'utils/basePath';

import tvUrl from '@/assets/svgs/tv.svg';

import SuccessScreen from './SuccessScreen';

import './ForgotPassword.styles.scss';
import 'container/Login/Login.styles.scss';

type FormValues = {
	email: string;
	orgId: string;
};

export type ForgotPasswordRouteState = {
	email: string;
	orgId?: string;
	orgs: OrgSessionContext[];
};

function ForgotPassword({
	email,
	orgId,
	orgs,
}: ForgotPasswordRouteState): JSX.Element {
	const {
		mutate: forgotPasswordMutate,
		isPending: isLoading,
		isSuccess,
		error: mutationError,
	} = useForgotPassword();

	const errorMessage = useMemo(() => {
		if (!mutationError) {
			return undefined;
		}

		try {
			ErrorResponseHandlerForGeneratedAPIs(mutationError);
		} catch (apiError) {
			return apiError as APIError;
		}
	}, [mutationError]);

	const initialOrgId = useMemo((): string | undefined => {
		if (orgId) {
			return orgId;
		}

		if (orgs.length === 1) {
			return orgs[0]?.id;
		}

		return undefined;
	}, [orgId, orgs]);

	const { control, register, handleSubmit, watch } = useForm<FormValues>({
		values: { email, orgId: initialOrgId ?? '' },
	});

	const watchedEmail = watch('email');
	const selectedOrgId = watch('orgId');

	const hasMultipleOrgs = orgs.length > 1;

	const submitDisabledReason = useMemo((): string | undefined => {
		if (!watchedEmail?.trim()) {
			return 'Enter your email first';
		}

		// Ensure we have an orgId (either selected from dropdown or the initial one)
		const currentOrgId = hasMultipleOrgs ? selectedOrgId : initialOrgId;
		return currentOrgId ? undefined : 'Select an organization first';
	}, [watchedEmail, selectedOrgId, initialOrgId, hasMultipleOrgs]);

	const onSubmit = useCallback(
		(values: FormValues): void => {
			const currentOrgId = hasMultipleOrgs ? values.orgId : initialOrgId;

			if (!currentOrgId) {
				return;
			}

			// Call the forgot password API
			forgotPasswordMutate({
				data: {
					email: values.email,
					orgId: currentOrgId,
					frontendBaseURL: getBaseUrl(),
				},
			});
		},
		[forgotPasswordMutate, initialOrgId, hasMultipleOrgs],
	);

	const handleBackToLogin = useCallback((): void => {
		navigate(ROUTES.LOGIN);
	}, []);

	// Success screen
	if (isSuccess) {
		return <SuccessScreen onBackToLogin={handleBackToLogin} />;
	}

	// Form screen
	return (
		<div className="login-form-container">
			<form onSubmit={handleSubmit(onSubmit)} className="forgot-password-form">
				<div className="login-form-header">
					<div className="login-form-emoji">
						<img src={tvUrl} alt="TV" width="32" height="32" />
					</div>
					<h4 className="forgot-password-title">Forgot your password?</h4>
					<p className="forgot-password-description">
						Send a reset link to your inbox and get back to monitoring.
					</p>
				</div>

				<div className="login-form-card">
					<div className="forgot-password-field">
						<label className="forgot-password-label" htmlFor="forgotPasswordEmail">
							Email address
						</label>
						<Input
							type="email"
							id="forgotPasswordEmail"
							testId="email"
							required
							disabled
							disabledTooltip={undefined}
							{...register('email')}
						/>
					</div>

					{hasMultipleOrgs && (
						<div className="forgot-password-field">
							<label className="forgot-password-label" htmlFor="orgId">
								Organization Name
							</label>
							<Controller
								control={control}
								name="orgId"
								rules={{ required: 'Please select your organization' }}
								render={({ field, fieldState }): JSX.Element => (
									<>
										<Select
											id="orgId"
											testId="orgId"
											nullable
											width="100%"
											placeholder="Select your organization"
											items={orgs.map((org) => ({
												type: SelectItemKind.Item,
												value: org.id,
												label: org.name || 'default',
											}))}
											value={field.value || null}
											onChange={(value): void => field.onChange(value ?? '')}
										/>
										{fieldState.error && (
											<span className="forgot-password-error" role="alert">
												{fieldState.error.message}
											</span>
										)}
									</>
								)}
							/>
						</div>
					)}
				</div>

				{errorMessage && <AuthError error={errorMessage} />}

				<div className="login-form-actions forgot-password-actions">
					<Button
						size="md"
						color="secondary"
						variant="solid"
						type="button"
						testId="forgot-password-back"
						width="100%"
						onClick={handleBackToLogin}
						prefix={<ArrowLeft size={12} />}
					>
						Back to login
					</Button>

					<Button
						disabledTooltip={submitDisabledReason}
						size="md"
						disabled={Boolean(submitDisabledReason)}
						loading={isLoading}
						variant="solid"
						color="primary"
						type="submit"
						testId="forgot-password-submit"
						width="100%"
						suffix={<ArrowRight size={12} />}
					>
						{isLoading ? 'Sending...' : 'Send reset link'}
					</Button>
				</div>
			</form>
		</div>
	);
}

export default ForgotPassword;
