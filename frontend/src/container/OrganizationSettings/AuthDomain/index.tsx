import { HTMLAttributes, useCallback, useMemo, useState } from 'react';
import { Plus, Trash2, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { toast } from '@signozhq/ui/toast';
import { Modal, Table, TableColumnsType as ColumnsType } from 'antd';
import { ErrorResponseHandlerForGeneratedAPIs } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import {
	useDeleteAuthDomain,
	useListAuthDomains,
} from 'api/generated/services/authdomains';
import {
	AuthtypesGettableAuthDomainDTO,
	RenderErrorResponseDTO,
} from 'api/generated/services/sigNoz.schemas';
import { AxiosError } from 'axios';
import ErrorContent from 'components/ErrorModal/components/ErrorContent';
import CopyToClipboard from 'periscope/components/CopyToClipboard';
import { useErrorModal } from 'providers/ErrorModalProvider';
import APIError from 'types/api/error';
import { getAbsoluteUrl } from 'utils/basePath';

import CreateEdit from './CreateEdit/CreateEdit';
import SSOEnforcementToggle from './SSOEnforcementToggle';

import './AuthDomain.styles.scss';
import '../../IngestionSettings/IngestionSettings.styles.scss';
import { useAuthZ } from '@/lib/authz/hooks/useAuthZ/useAuthZ';
import {
	AuthDomainListPermission,
	buildAuthDomainDeletePermission,
} from '@/lib/authz/hooks/useAuthZ/permissions/auth-domain.permissions';
import { AuthZGuardContent } from '@/lib/authz/components/AuthZGuard/AuthZGuardContent';
import AuthZButton from '@/lib/authz/components/AuthZButton/AuthZButton';

export const SSOType = new Map<string, string>([
	['google', 'Google Auth'],
	['saml', 'SAML'],
	['email_password', 'Email Password'],
	['oidc', 'OIDC'],
]);

function AuthDomain(): JSX.Element {
	const [record, setRecord] = useState<AuthtypesGettableAuthDomainDTO>();
	const [addDomain, setAddDomain] = useState<boolean>(false);
	const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
	const [activeDomain, setActiveDomain] =
		useState<AuthtypesGettableAuthDomainDTO | null>(null);

	const { showErrorModal } = useErrorModal();

	const { permissions: authzPermissions } = useAuthZ([AuthDomainListPermission]);

	const canListAuthDomains =
		authzPermissions?.[AuthDomainListPermission]?.isGranted ?? false;

	const {
		data: authDomainListResponse,
		isLoading: isLoadingAuthDomainListResponse,
		isFetching: isFetchingAuthDomainListResponse,
		error: errorFetchingAuthDomainListResponse,
		refetch: refetchAuthDomainListResponse,
	} = useListAuthDomains({ query: { enabled: canListAuthDomains } });

	const { mutate: deleteAuthDomain, isPending: isLoading } =
		useDeleteAuthDomain<AxiosError<RenderErrorResponseDTO>>();

	const showDeleteModal = useCallback(
		(domain: AuthtypesGettableAuthDomainDTO): void => {
			setActiveDomain(domain);
			setIsDeleteModalOpen(true);
		},
		[],
	);

	const hideDeleteModal = useCallback((): void => {
		setIsDeleteModalOpen(false);
		setActiveDomain(null);
	}, []);

	const handleDeleteDomain = useCallback((): void => {
		if (!activeDomain?.id) {
			return;
		}

		deleteAuthDomain(
			{ pathParams: { id: activeDomain.id } },
			{
				onSuccess: () => {
					toast.success('Domain deleted successfully');
					void refetchAuthDomainListResponse();
					hideDeleteModal();
				},
				onError: (error) => {
					try {
						ErrorResponseHandlerForGeneratedAPIs(error);
					} catch (apiError) {
						showErrorModal(apiError as APIError);
					}
				},
			},
		);
	}, [
		activeDomain,
		deleteAuthDomain,
		hideDeleteModal,

		refetchAuthDomainListResponse,
		showErrorModal,
	]);

	const formattedError = useMemo(() => {
		if (!errorFetchingAuthDomainListResponse) {
			return null;
		}

		let errorResult: APIError | null = null;
		try {
			ErrorResponseHandlerForGeneratedAPIs(errorFetchingAuthDomainListResponse);
		} catch (error) {
			errorResult = error as APIError;
		}
		return errorResult;
	}, [errorFetchingAuthDomainListResponse]);

	const columns: ColumnsType<AuthtypesGettableAuthDomainDTO> = useMemo(
		() => [
			{
				title: 'Domain',
				dataIndex: 'name',
				key: 'name',
				width: 100,
				render: (val): JSX.Element => <span>{val}</span>,
			},
			{
				title: 'Enforce SSO',
				dataIndex: 'enabled',
				key: 'enabled',
				width: 80,
				render: (
					value: boolean,
					record: AuthtypesGettableAuthDomainDTO,
				): JSX.Element => (
					<SSOEnforcementToggle isDefaultChecked={!!value} record={record} />
				),
			},
			{
				title: 'IDP Initiated SSO URL',
				dataIndex: 'relayState',
				key: 'relayState',
				width: 80,
				render: (_, record: AuthtypesGettableAuthDomainDTO): JSX.Element => {
					const relayPath = record.authNProviderInfo?.relayStatePath;
					if (!relayPath) {
						return <span className="auth-domain-list-na">N/A</span>;
					}

					const href = getAbsoluteUrl(`/${relayPath}`);
					return <CopyToClipboard textToCopy={href} />;
				},
			},
			{
				title: 'Action',
				dataIndex: 'action',
				key: 'action',
				width: 100,
				render: (_, record: AuthtypesGettableAuthDomainDTO): JSX.Element => (
					<section className="auth-domain-list-column-action">
						<Button
							size="md"
							color="primary"
							onClick={(): void => setRecord(record)}
							variant="link"
							testId="auth-domain-configure"
						>
							Configure {SSOType.get(record.config?.kind || '')}
						</Button>
						<Button
							size="md"
							color="danger"
							onClick={(): void => showDeleteModal(record)}
							variant="link"
							testId="auth-domain-delete"
						>
							Delete
						</Button>
					</section>
				),
			},
		],
		[showDeleteModal],
	);

	return (
		<div className="auth-domain">
			<section className="auth-domain-header">
				<h3 className="auth-domain-title" data-testid="auth-domain-title">
					Authenticated Domains
				</h3>
				<Button
					prefix={<Plus size="md" />}
					onClick={(): void => {
						setAddDomain(true);
					}}
					variant="solid"
					size="sm"
					color="primary"
					testId="auth-domain-add"
				>
					Add Domain
				</Button>
			</section>
			{formattedError && <ErrorContent error={formattedError} />}
			<AuthZGuardContent checks={[AuthDomainListPermission]}>
				{!errorFetchingAuthDomainListResponse ? (
					<Table
						columns={columns}
						dataSource={authDomainListResponse?.data}
						onRow={(
							record: AuthtypesGettableAuthDomainDTO,
						): HTMLAttributes<HTMLElement> =>
							// data-* attributes are valid row props but absent from the antd typing
							({
								'data-testid': `auth-domain-row-${record.name}`,
							}) as unknown as HTMLAttributes<HTMLElement>
						}
						loading={
							isLoadingAuthDomainListResponse || isFetchingAuthDomainListResponse
						}
						className="auth-domain-list"
						rowKey="id"
					/>
				) : (
					<></>
				)}
			</AuthZGuardContent>
			{(addDomain || record) && (
				<CreateEdit
					isCreate={!record}
					record={record}
					onClose={(): void => {
						setAddDomain(false);
						setRecord(undefined);
						if (canListAuthDomains) {
							void refetchAuthDomainListResponse();
						}
					}}
				/>
			)}

			<Modal
				className="delete-ingestion-key-modal auth-domain-delete-modal"
				title={<span className="title">Delete Domain</span>}
				open={isDeleteModalOpen}
				closable
				onCancel={hideDeleteModal}
				destroyOnClose
				footer={[
					<Button
						size="md"
						variant="solid"
						color="secondary"
						key="cancel"
						onClick={hideDeleteModal}
						prefix={<X size={16} />}
						testId="auth-domain-delete-cancel"
					>
						Cancel
					</Button>,
					<AuthZButton
						size="md"
						variant="solid"
						color="danger"
						key="submit"
						prefix={<Trash2 size={16} />}
						onClick={handleDeleteDomain}
						loading={isLoading}
						testId="auth-domain-delete-confirm"
						checks={
							isDeleteModalOpen && activeDomain?.id
								? [buildAuthDomainDeletePermission(activeDomain.id)]
								: []
						}
					>
						Delete Domain
					</AuthZButton>,
				]}
			>
				<p className="delete-text">
					Are you sure you want to delete the domain{' '}
					<strong>{activeDomain?.name}</strong>? This action cannot be undone.
				</p>
			</Modal>
		</div>
	);
}

export default AuthDomain;
