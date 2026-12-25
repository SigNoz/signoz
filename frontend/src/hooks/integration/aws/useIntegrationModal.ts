import {
	Dispatch,
	SetStateAction,
	useCallback,
	useMemo,
	useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, UseFormReturn } from 'react-hook-form';
import { toast } from '@signozhq/ui/toast';
import {
	CreateAccountMutationResult,
	GetConnectionCredentialsQueryResult,
	invalidateListAccounts,
	useCreateAccount,
	useGetConnectionCredentials,
} from 'api/generated/services/cloudintegration';
import {
	CloudintegrationtypesAccountDTO,
	CloudintegrationtypesCredentialsDTO,
	CloudintegrationtypesPostableAccountDTO,
} from 'api/generated/services/sigNoz.schemas';
import { INTEGRATION_TYPES } from 'container/Integrations/constants';
import {
	ActiveViewEnum,
	AwsIntegrationFormValues,
	ModalStateEnum,
} from 'container/Integrations/HeroSection/types';
import useAxiosError from 'hooks/useAxiosError';
import { regions } from 'utils/regions';
import { useQueryCallbacks } from 'hooks/useQueryCallbacks';

import logEvent from '../../../api/common/logEvent';
import { useAgentConnectionPolling } from '../useAgentConnectionPolling';

interface UseIntegrationModalProps {
	onClose: () => void;
}

interface UseIntegrationModal {
	form: UseFormReturn<AwsIntegrationFormValues>;
	modalState: ModalStateEnum;
	setModalState: Dispatch<SetStateAction<ModalStateEnum>>;
	isLoading: boolean;
	activeView: ActiveViewEnum;
	selectedRegions: string[];
	includeAllRegions: boolean;
	isGeneratingCommand: boolean;
	connectionCommand: string | null;
	setSelectedRegions: Dispatch<SetStateAction<string[]>>;
	setIncludeAllRegions: Dispatch<SetStateAction<boolean>>;
	handleRegionSelect: () => void;
	handleSubmit: () => Promise<void>;
	handleClose: () => void;
	setActiveView: (view: ActiveViewEnum) => void;
	allRegions: string[];
	connectionParams?: CloudintegrationtypesCredentialsDTO;
	isConnectionParamsLoading: boolean;
	checkConnectionAgain: () => void;
}

export function useIntegrationModal({
	onClose,
}: UseIntegrationModalProps): UseIntegrationModal {
	const queryClient = useQueryClient();
	const form = useForm<AwsIntegrationFormValues>({
		mode: 'onChange',
		defaultValues: {
			region: '',
			ingestionUrl: '',
			ingestionKey: '',
			sigNozApiUrl: '',
			sigNozApiKey: '',
		},
	});
	const { handleSubmit: submitForm } = form;
	const { isSubmitting: isLoading } = form.formState;
	const [modalState, setModalState] = useState<ModalStateEnum>(
		ModalStateEnum.FORM,
	);
	const [accountId, setAccountId] = useState<string | undefined>();
	const [connectionCommand, setConnectionCommand] = useState<string | null>(
		null,
	);
	const [activeView, setActiveView] = useState<ActiveViewEnum>(
		ActiveViewEnum.FORM,
	);
	const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
	const [includeAllRegions, setIncludeAllRegions] = useState(false);
	const allRegions = useMemo(
		() => regions.flatMap((r) => r.subRegions.map((sr) => sr.name)),
		[],
	);

	const handleRegionSelect = useCallback((): void => {
		setActiveView(ActiveViewEnum.SELECT_REGIONS);
	}, []);

	const handleClose = useCallback((): void => {
		setActiveView(ActiveViewEnum.FORM);
		setSelectedRegions([]);
		setIncludeAllRegions(false);
		setModalState(ModalStateEnum.FORM);
		setConnectionCommand(null);
		onClose();
	}, [onClose]);

	const handleConnectionSuccess = useCallback(
		(account: CloudintegrationtypesAccountDTO): void => {
			void logEvent('AWS Integration: Account connected', {
				cloudAccountId: account.providerAccountId ?? account.id,
				status: account.agentReport,
			});
			toast.success('AWS account connected successfully', {
				position: 'bottom-right',
			});
			void invalidateListAccounts(queryClient, {
				cloudProvider: INTEGRATION_TYPES.AWS,
			});
			handleClose();
		},
		[handleClose, queryClient],
	);

	const handleConnectionTimeout = useCallback((): void => {
		setModalState(ModalStateEnum.ERROR);
		void logEvent('AWS Integration: Account connection attempt timed out', {
			id: accountId,
		});
	}, [accountId]);

	const handleConnectionError = useCallback((): void => {
		setModalState(ModalStateEnum.ERROR);
	}, []);

	const checkConnectionAgain = useCallback((): void => {
		setModalState(ModalStateEnum.WAITING);
	}, []);

	useAgentConnectionPolling({
		cloudProvider: INTEGRATION_TYPES.AWS,
		accountId: accountId ?? '',
		enabled: modalState === ModalStateEnum.WAITING && accountId !== undefined,
		onConnected: handleConnectionSuccess,
		onTimeout: handleConnectionTimeout,
		onError: handleConnectionError,
	});

	const { mutate: createAccount, isPending: isGeneratingCommand } =
		useCreateAccount();

	const handleError = useAxiosError();
	const credentialsQuery =
		useGetConnectionCredentials<GetConnectionCredentialsQueryResult>({
			cloudProvider: INTEGRATION_TYPES.AWS,
		});
	const { data: connectionParams, isLoading: isConnectionParamsLoading } =
		credentialsQuery;

	useQueryCallbacks(credentialsQuery, { onError: handleError });

	const handleGenerateCommand = useCallback(
		(payload: CloudintegrationtypesPostableAccountDTO): void => {
			createAccount(
				{
					pathParams: { cloudProvider: INTEGRATION_TYPES.AWS },
					data: payload,
				},
				{
					onSuccess: (response: CreateAccountMutationResult) => {
						const accountId = response.data.id;
						const command = response.data.connectionArtifact.aws?.cliCommand;
						if (!command) {
							setModalState(ModalStateEnum.ERROR);
							toast.danger('Failed to generate the AWS setup command', {
								action: { label: 'Dismiss' },
								position: 'bottom-right',
							});
							return;
						}

						void logEvent('AWS Integration: Account connection command generated', {
							id: accountId,
						});
						setConnectionCommand(command);
						setModalState(ModalStateEnum.WAITING);
						setAccountId(accountId);
					},
					onError: () => {
						setModalState(ModalStateEnum.ERROR);
						toast.danger('Failed to create account connection', {
							action: { label: 'Dismiss' },
							position: 'bottom-right',
						});
					},
				},
			);
		},
		[createAccount],
	);

	const handleSubmit = useCallback(async (): Promise<void> => {
		await submitForm((values) => {
			const payload: CloudintegrationtypesPostableAccountDTO = {
				config: {
					aws: {
						deploymentRegion: values.region,
						regions: selectedRegions,
					},
				},
				credentials: {
					ingestionUrl: connectionParams?.data?.ingestionUrl || values.ingestionUrl,
					ingestionKey: connectionParams?.data?.ingestionKey || values.ingestionKey,
					sigNozApiUrl: connectionParams?.data?.sigNozApiUrl || values.sigNozApiUrl,
					sigNozApiKey: connectionParams?.data?.sigNozApiKey || values.sigNozApiKey,
				},
			};

			handleGenerateCommand(payload);
		})();
	}, [submitForm, selectedRegions, handleGenerateCommand, connectionParams]);

	return {
		form,
		modalState,
		isLoading,
		activeView,
		selectedRegions,
		includeAllRegions,
		isGeneratingCommand,
		connectionCommand,
		setSelectedRegions,
		setIncludeAllRegions,
		handleRegionSelect,
		handleSubmit,
		handleClose,
		setActiveView,
		allRegions,
		setModalState,
		connectionParams: connectionParams?.data as
			| CloudintegrationtypesCredentialsDTO
			| undefined,
		isConnectionParamsLoading,
		checkConnectionAgain,
	};
}
