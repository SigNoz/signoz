import { useMemo } from 'react';
import { ArrowLeft } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Divider } from '@signozhq/ui/divider';
import { ToggleGroup } from '@signozhq/ui/toggle-group';
import { Tabs } from '@signozhq/ui/tabs';
import { Typography } from '@signozhq/ui/typography';
import { Skeleton } from '@signozhq/ui/skeleton';
import { useGetRole } from 'api/generated/services/role';
import ErrorInPlace from 'components/ErrorInPlace/ErrorInPlace';
import { useDeleteRoleModal } from 'container/RolesSettings/DeleteRoleModal/useDeleteRoleModal';
import { transformApiToRolePermissions } from 'container/RolesSettings/hooks/useRolePermissions';
import { useRolesFeatureGate } from 'hooks/useRolesFeatureGate';
import { withAuthZContent } from 'lib/authz/components/withAuthZ/withAuthZContent';
import { buildRoleReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/role.permissions';
import { useTimezone } from 'providers/Timezone';
import APIError from 'types/api/error';
import { RoleType } from 'types/roles';
import { toAPIError } from 'utils/errorUtils';

import DeleteRoleModal from '../DeleteRoleModal/DeleteRoleModal';
import PermissionOverview from './components/PermissionOverview';
import ReadOnlyJsonViewer from './ReadOnlyJsonViewer';
import { useViewRolePageActions } from './useViewRolePageActions';

import styles from './ViewRolePage.module.scss';
import { ViewRolePageHeaderActions } from 'container/RolesSettings/ViewRolePage/ViewRolePageHeaderActions';

interface ViewRoleContentProps {
	roleId: string;
	roleName: string;
	viewMode: 'list' | 'json';
	expandedResources: Set<string>;
	setExpandedResources: (resources: Set<string>) => void;
	handleModeChange: (value: string) => void;
	handleTabChange: (key: string) => void;
	activeTab: 'overview';
}

function ViewRoleContentInner({
	roleId,
	viewMode,
	expandedResources,
	setExpandedResources,
	handleModeChange,
	handleTabChange,
	activeTab,
}: ViewRoleContentProps): JSX.Element {
	const { formatTimezoneAdjustedTimestampOptional } = useTimezone();

	const { data, isLoading, error } = useGetRole(
		{ id: roleId },
		{ query: { enabled: !!roleId } },
	);
	const role = data?.data;

	const tabItems = useMemo(
		() => [
			{
				key: 'overview' as const,
				label: 'Overview',
				children: (
					<div className={styles.permissionSection}>
						<div className={styles.permissionHeader}>
							<Typography
								variant="uppercase"
								size="small"
								weight="medium"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								Transaction Groups
							</Typography>
							<hr className={styles.permissionDivider} />
							<ToggleGroup
								variant="outlined"
								color="secondary"
								type="single"
								size="sm"
								value={viewMode}
								onChange={handleModeChange}
								testId="permission-view-mode"
								items={[
									{
										value: 'list',
										label: 'List',
										testId: 'permission-view-mode-list',
									},
									{
										value: 'json',
										label: 'JSON',
										testId: 'permission-view-mode-json',
									},
								]}
							/>
						</div>

						<div className={styles.permissionContent}>
							{viewMode === 'list' ? (
								<PermissionOverview
									roleId={roleId}
									expandedResources={expandedResources}
									onExpandedResourcesChange={setExpandedResources}
								/>
							) : role ? (
								<ReadOnlyJsonViewer permissions={transformApiToRolePermissions(role)} />
							) : null}
						</div>
					</div>
				),
			},
		],
		[
			viewMode,
			handleModeChange,
			roleId,
			role,
			expandedResources,
			setExpandedResources,
		],
	);

	if (isLoading) {
		return (
			<div data-testid="view-role-loading">
				<Skeleton active paragraph={{ rows: 10 }} />
			</div>
		);
	}

	if (error) {
		return (
			<ErrorInPlace
				error={toAPIError(error, 'Failed to load role details')}
				data-testid="role-error-banner"
			/>
		);
	}

	if (!role) {
		return <></>;
	}

	return (
		<div className={styles.viewRolePageContent}>
			<div className={styles.viewRolePageForm}>
				<div className={styles.formField}>
					<label htmlFor="role-description" className={styles.formLabel}>
						Description
					</label>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{role.description}
					</Typography>
				</div>
				<div className={styles.formRow}>
					<div className={styles.formField}>
						<label htmlFor="role-created-at" className={styles.formLabel}>
							Created At
						</label>
						<Badge textTransform="none" variant="solid" color="secondary">
							{formatTimezoneAdjustedTimestampOptional(role.createdAt)}
						</Badge>
					</div>
					<div className={styles.formField}>
						<label htmlFor="role-modified-at" className={styles.formLabel}>
							Last Modified At
						</label>
						<Badge textTransform="none" variant="solid" color="secondary">
							{formatTimezoneAdjustedTimestampOptional(role.updatedAt)}
						</Badge>
					</div>
				</div>
			</div>

			<Divider />

			<div className={styles.roleTabs}>
				<Tabs
					variant="primary"
					orientation="horizontal"
					alignment="start"
					value={activeTab}
					onChange={handleTabChange}
					noTabContentPadding
					items={tabItems}
				/>
			</div>
		</div>
	);
}

const ViewRoleContent = withAuthZContent<ViewRoleContentProps>(
	ViewRoleContentInner,
	{
		checks: (props: ViewRoleContentProps) =>
			props.roleName ? [buildRoleReadPermission(props.roleName)] : [],
		fallbackOnLoading: (
			<div data-testid="view-role-loading">
				<Skeleton active paragraph={{ rows: 10 }} />
			</div>
		),
	},
);

function ViewRolePage(): JSX.Element {
	const { isRolesEnabled, isLoading: isFeatureGateLoading } =
		useRolesFeatureGate();

	const {
		roleId,
		roleName,
		activeTab,
		viewMode,
		expandedResources,
		setExpandedResources,
		handleRedirectToUpdate,
		handleCancel,
		handleModeChange,
		handleTabChange,
	} = useViewRolePageActions();

	const { data, isLoading: isRoleLoading } = useGetRole(
		{ id: roleId ?? '' },
		{ query: { enabled: !!roleId } },
	);
	const role = data?.data;
	const isManaged = role?.type === RoleType.MANAGED;

	const {
		isDeleteModalOpen,
		deleteError,
		handleOpenDeleteModal,
		handleCloseDeleteModal,
		handleConfirmDelete,
	} = useDeleteRoleModal({
		roleId,
		isManaged: isManaged ?? false,
		onDeleteSuccess: handleCancel,
	});

	if (!isRolesEnabled && !isFeatureGateLoading) {
		return (
			<div className={styles.viewRolePage} data-testid="view-role-page">
				<div className={styles.viewRolePageHeader}>
					<div className={styles.viewRolePageHeaderLeft}>
						<Button
							size="md"
							variant="ghost"
							color="secondary"
							onClick={handleCancel}
							testId="cancel-button"
							icon
							aria-label="Back"
						>
							<ArrowLeft size={16} />
						</Button>
						<Typography
							variant="label"
							size="large"
							weight="bold"
							color="inherit"
							as="h3"
							marginY={4}
							textOverflow="wrap"
						>
							View Role
						</Typography>
					</div>
				</div>

				<ErrorInPlace
					error={
						new APIError({
							httpStatusCode: 403,
							error: {
								code: 'FEATURE_DISABLED',
								message:
									'Custom roles feature is not available. Please check your license or feature configuration.',
								url: '',
								errors: [],
							},
						})
					}
					data-testid="feature-gate-error-banner"
				/>
			</div>
		);
	}

	if (isFeatureGateLoading) {
		return (
			<div className={styles.viewRolePage}>
				<Skeleton active paragraph={{ rows: 13 }} />
			</div>
		);
	}

	return (
		<div className={styles.viewRolePage} data-testid="view-role-page">
			<div className={styles.viewRolePageHeader}>
				<div className={styles.viewRolePageHeaderLeft}>
					<Button
						size="md"
						variant="ghost"
						color="secondary"
						onClick={handleCancel}
						testId="cancel-button"
						icon
						aria-label="Back"
					>
						<ArrowLeft size={16} />
					</Button>
					<Typography
						variant="label"
						size="large"
						weight="bold"
						color="inherit"
						as="h3"
						marginY={4}
						textOverflow="wrap"
					>
						{'Role - ' + (roleName || 'Loading role...')}
					</Typography>
				</div>

				<ViewRolePageHeaderActions
					isRoleLoading={isRoleLoading}
					isManaged={isManaged}
					roleName={roleName}
					handleOpenDeleteModal={handleOpenDeleteModal}
					handleRedirectToUpdate={handleRedirectToUpdate}
				/>
			</div>

			{roleId && (
				<ViewRoleContent
					roleId={roleId}
					roleName={roleName}
					viewMode={viewMode}
					expandedResources={expandedResources}
					setExpandedResources={setExpandedResources}
					handleModeChange={handleModeChange}
					handleTabChange={handleTabChange}
					activeTab={activeTab}
				/>
			)}

			<DeleteRoleModal
				isOpen={isDeleteModalOpen}
				roleName={roleName}
				error={deleteError}
				onCancel={handleCloseDeleteModal}
				onConfirm={handleConfirmDelete}
			/>
		</div>
	);
}

export default ViewRolePage;
