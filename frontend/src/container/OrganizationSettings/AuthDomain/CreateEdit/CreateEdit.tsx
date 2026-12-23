import { useCallback, useMemo, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Form } from '@signozhq/ui/form';
import { toast } from '@signozhq/ui/toast';
import { ErrorResponseHandlerV2 } from 'api/ErrorResponseHandlerV2';
import {
	useCreateAuthDomain,
	useUpdateAuthDomain,
} from 'api/generated/services/authdomains';
import {
	AuthtypesAuthNProviderDTO,
	AuthtypesGettableAuthDomainDTO,
	RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import { AxiosError } from 'axios';
import { FeatureKeys } from 'constants/features';
import { useAppContext } from 'providers/App/App';
import { useErrorModal } from 'providers/ErrorModalProvider';
import { ErrorV2Resp } from 'types/api';
import APIError from 'types/api/error';

import AuthnProviderSelector from './AuthnProviderSelector';
import {
	FormValues,
	kindToProvider,
	omitUntouchedMappings,
	prepareConfig,
	prepareInitialValues,
	prepareRoleMapping,
} from './CreateEdit.utils';
import { getDialogHeader } from './dialogHeader';
import ConfigureGoogleAuthAuthnProvider from './Providers/AuthnGoogleAuth';
import ConfigureOIDCAuthnProvider from './Providers/AuthnOIDC';
import ConfigureSAMLAuthnProvider from './Providers/AuthnSAML';

function configureAuthnProvider(
	authnProvider: string,
	isCreate: boolean,
): JSX.Element {
	switch (authnProvider) {
		case 'saml':
			return <ConfigureSAMLAuthnProvider isCreate={isCreate} />;
		case 'google':
			return <ConfigureGoogleAuthAuthnProvider isCreate={isCreate} />;
		case 'oidc':
			return <ConfigureOIDCAuthnProvider isCreate={isCreate} />;
		default:
			return <ConfigureGoogleAuthAuthnProvider isCreate={isCreate} />;
	}
}

interface CreateOrEditProps {
	isCreate: boolean;
	onClose: () => void;
	record?: AuthtypesGettableAuthDomainDTO;
}

function CreateOrEdit(props: CreateOrEditProps): JSX.Element {
	const { isCreate, record, onClose } = props;
	const initialValues = useMemo(() => prepareInitialValues(record), [record]);
	const form = useForm<FormValues>({
		defaultValues: initialValues,
		mode: 'onChange',
		shouldFocusError: false,
	});
	const { handleSubmit, reset } = form;
	const [authnProvider, setAuthnProvider] = useState<
		AuthtypesAuthNProviderDTO | ''
	>(kindToProvider(record?.config?.kind));

	const { showErrorModal } = useErrorModal();
	const { featureFlags } = useAppContext();

	const handleError = useCallback(
		(error: AxiosError<RenderErrorResponseDTO>): void => {
			try {
				ErrorResponseHandlerV2(error as AxiosError<ErrorV2Resp>);
			} catch (apiError) {
				showErrorModal(apiError as APIError);
			}
		},
		[showErrorModal],
	);
	const samlEnabled =
		featureFlags?.find((flag) => flag.name === FeatureKeys.SSO)?.active || false;

	const { mutate: createAuthDomain, isLoading: isCreating } =
		useCreateAuthDomain<AxiosError<RenderErrorResponseDTO>>();

	const { mutate: updateAuthDomain, isLoading: isUpdating } =
		useUpdateAuthDomain<AxiosError<RenderErrorResponseDTO>>();

	const saveDomain = (formValues: FormValues): void => {
		if (authnProvider === '') {
			return;
		}

		const values = omitUntouchedMappings(formValues, initialValues);
		const name = values.name ?? '';
		const config = prepareConfig(values, authnProvider);
		const roleMapping = prepareRoleMapping(values);

		if (!config) {
			return;
		}

		if (isCreate) {
			createAuthDomain(
				{
					data: {
						name,
						enabled: true,
						config,
						roleMapping,
					},
				},
				{
					onSuccess: () => {
						toast.success('Domain created successfully');
						onClose();
					},
					onError: handleError,
				},
			);
		} else {
			if (!record?.id) {
				return;
			}

			updateAuthDomain(
				{
					pathParams: { id: record.id },
					data: {
						enabled: values.enabled ?? false,
						config,
						roleMapping,
					},
				},
				{
					onSuccess: () => {
						toast.success('Domain updated successfully');
						onClose();
					},
					onError: handleError,
				},
			);
		}
	};

	const onSubmitHandler = handleSubmit(saveDomain);

	const onBackHandler = useCallback((): void => {
		reset();
		setAuthnProvider('');
	}, [reset]);

	const isSelectingProvider = isCreate && authnProvider === '';
	const { title, description } = getDialogHeader(authnProvider);

	return (
		<Dialog
			open
			onClose={(): void => onClose()}
			title={title}
			description={description}
			width={authnProvider ? 'extra-wide' : 'base'}
			footerSuffix={
				authnProvider !== '' && (
					<>
						{isCreate && (
							<Button
								size="md"
								onClick={onBackHandler}
								variant="solid"
								color="secondary"
								testId="auth-domain-back"
							>
								Back
							</Button>
						)}
						{!isCreate && (
							<Button
								size="md"
								onClick={onClose}
								variant="solid"
								color="secondary"
								testId="auth-domain-cancel"
							>
								Cancel
							</Button>
						)}
						<Button
							size="md"
							onClick={onSubmitHandler}
							variant="solid"
							color="primary"
							loading={isCreating || isUpdating}
							testId="auth-domain-save"
						>
							Save Changes
						</Button>
					</>
				)
			}
		>
			<FormProvider {...form}>
				<Form
					id="auth-domain"
					testId="auth-domain-form"
					onSubmit={(): void => void onSubmitHandler()}
				>
					{isSelectingProvider && (
						<AuthnProviderSelector
							setAuthnProvider={setAuthnProvider}
							samlEnabled={samlEnabled}
						/>
					)}
					{authnProvider !== '' && configureAuthnProvider(authnProvider, isCreate)}
				</Form>
			</FormProvider>
		</Dialog>
	);
}

CreateOrEdit.defaultProps = {
	record: null,
};

export default CreateOrEdit;
