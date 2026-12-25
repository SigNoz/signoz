import { useCallback, useMemo, useState } from 'react';
import { Plus, Trash2, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Pagination } from '@signozhq/ui/pagination';
import { toast } from '@signozhq/ui/toast';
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
import TanStackTable from 'components/TanStackTableView';
import { useErrorModal } from 'providers/ErrorModalProvider';
import APIError from 'types/api/error';

import CreateEdit from './CreateEdit/CreateEdit';
import {
	getAuthDomainColumns,
	getAuthDomainRowKey,
	getAuthDomainRowTestId,
} from './table.config';

import './AuthDomain.styles.scss';
import { useAuthZ } from '@/lib/authz/hooks/useAuthZ/useAuthZ';
import {
	AuthDomainListPermission,
	buildAuthDomainDeletePermission,
} from '@/lib/authz/hooks/useAuthZ/permissions/auth-domain.permissions';
import { AuthZGuardContent } from '@/lib/authz/components/AuthZGuard/AuthZGuardContent';
import AuthZButton from '@/lib/authz/components/AuthZButton/AuthZButton';

const PAGE_SIZE = 10;

function AuthDomain(): JSX.Element {
	const [record, setRecord] = useState<AuthtypesGettableAuthDomainDTO>();
	const [addDomain, setAddDomain] = useState<boolean>(false);
	const [page, setPage] = useState(1);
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

	const domains = authDomainListResponse?.data ?? [];
	// Deleting the last row of the last page leaves `page` past the end.
	const currentPage = Math.min(
		page,
		Math.max(1, Math.ceil(domains.length / PAGE_SIZE)),
	);
	const pageRows = domains.slice(
		(currentPage - 1) * PAGE_SIZE,
		currentPage * PAGE_SIZE,
	);

	const columns = useMemo(
		() =>
			getAuthDomainColumns({
				onConfigure: setRecord,
				onDelete: showDeleteModal,
			}),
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
					<>
						<TanStackTable<AuthtypesGettableAuthDomainDTO>
							className="auth-domain-list"
							columns={columns}
							data={pageRows}
							isLoading={isLoadingAuthDomainListResponse}
							skeletonRowCount={3}
							getRowKey={getAuthDomainRowKey}
							getRowTestId={getAuthDomainRowTestId}
							emptyContent={<div className="auth-domain-list-empty">No data</div>}
							disableVirtualScroll
						/>
						{domains.length > PAGE_SIZE && (
							<div className="auth-domain-list-pagination">
								<Pagination
									testId="auth-domain-list-pagination"
									current={currentPage}
									pageSize={PAGE_SIZE}
									total={domains.length}
									onPageChange={setPage}
								/>
							</div>
						)}
					</>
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

			<Dialog
				title="Delete Domain"
				width="narrow"
				open={isDeleteModalOpen}
				onClose={hideDeleteModal}
				footerSuffix={
					<>
						<Button
							size="md"
							variant="solid"
							color="secondary"
							onClick={hideDeleteModal}
							prefix={<X size={16} />}
							testId="auth-domain-delete-cancel"
						>
							Cancel
						</Button>
						<AuthZButton
							size="md"
							variant="solid"
							color="danger"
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
						</AuthZButton>
					</>
				}
			>
				Are you sure you want to delete the domain{' '}
				<strong>{activeDomain?.name}</strong>? This action cannot be undone.
			</Dialog>
		</div>
	);
}

export default AuthDomain;
