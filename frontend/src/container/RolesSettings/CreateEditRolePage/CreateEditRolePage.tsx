import { useCallback, useState } from 'react';
import { ArrowLeft, SolidAlertTriangle } from '@signozhq/icons';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useAppNavigate } from 'lib/router/useAppNavigate';
import { matchRoute } from 'lib/router/matchRoute';
import { Button } from '@signozhq/ui/button';
import { AlertDialog } from '@signozhq/ui/alert-dialog';
import { Input } from '@signozhq/ui/input';
import { Typography } from '@signozhq/ui/typography';
import { Skeleton } from '@signozhq/ui/skeleton';
import ErrorInPlace from 'components/ErrorInPlace/ErrorInPlace';
import ROUTES from 'constants/routes';
import { useRolesFeatureGate } from 'hooks/useRolesFeatureGate';
import useUrlQuery from 'hooks/useUrlQuery';
import { useNavigationBlocker } from 'hooks/useNavigationBlocker';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { withAuthZPage } from 'lib/authz/components/withAuthZ/withAuthZPage';
import { RouterContext } from 'lib/authz/components/withAuthZ/withAuthZ';
import {
	buildRoleReadPermission,
	buildRoleUpdatePermission,
	RoleCreatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/role.permissions';
import APIError from 'types/api/error';

import PermissionEditor from './components/PermissionEditor';
import { useCreateEditRolePageActions } from './useCreateEditRolePageActions';

import styles from './CreateEditRolePage.module.scss';
import { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';

function authzCheckFn(
	_props: object,
	router: RouterContext,
): BrandedPermission[] {
	const match = router.matchPath<{ roleId: string }>(ROUTES.ROLE_DETAILS);
	const roleId = match?.roleId ?? 'new';
	const isCreateMode = roleId === 'new';

	if (isCreateMode) {
		return [RoleCreatePermission];
	}
	return [];
}

function CreateEditRolePageContent(): JSX.Element {
	const navigate = useAppNavigate();
	const { pathname } = useAppLocation();
	const urlQuery = useUrlQuery();
	const match = matchRoute<'roleId'>(pathname, ROUTES.ROLE_DETAILS);
	const roleId = match?.params?.roleId ?? 'new';
	const roleName = urlQuery.get('name') ?? '';
	const [hasJsonError, setHasJsonError] = useState(false);
	const { isRolesEnabled, isLoading: isFeatureGateLoading } =
		useRolesFeatureGate();

	const {
		formData,
		editorMode,
		setEditorMode,
		resources,
		setResources,
		isLoading,
		isSaving,
		hasUnsavedChanges,
		handleSave,
		handleCancel,
		handleFormChange,
		saveError,
		validationErrors,
		isCreateMode,
		loadError,
	} = useCreateEditRolePageActions(roleId, roleName);

	const { isBlocked, confirmNavigation, cancelNavigation, allowNextNavigation } =
		useNavigationBlocker(hasUnsavedChanges);

	const handleSaveAndNavigate = useCallback(async (): Promise<void> => {
		if (hasJsonError) {
			return;
		}

		const success = await handleSave();
		if (success) {
			allowNextNavigation();
			if (isCreateMode) {
				navigate(ROUTES.ROLES_SETTINGS);
			} else {
				const viewUrl = `${ROUTES.ROLE_DETAILS.replace(':roleId', roleId)}?name=${encodeURIComponent(roleName)}`;
				navigate(viewUrl);
			}
		}
	}, [
		handleSave,
		allowNextNavigation,
		navigate,
		hasJsonError,
		isCreateMode,
		roleId,
		roleName,
	]);

	if (!isRolesEnabled && !isFeatureGateLoading) {
		return (
			<div
				className={styles.createEditRolePage}
				data-testid="create-edit-role-page"
			>
				<div className={styles.createEditRolePageHeader}>
					<div className={styles.createEditRolePageHeaderLeft}>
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
							{isCreateMode ? 'Create Role' : 'Edit Role'}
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
			<div className={styles.createEditRolePage}>
				<Skeleton active paragraph={{ rows: 13 }} />
			</div>
		);
	}

	const title = isCreateMode
		? 'Create Role'
		: `Role - ${
				formData.name || (isLoading ? 'Loading role...' : 'Failed to load role')
			}`;

	const canCheckRolePermissions = !isCreateMode && !!roleName;

	const saveChecks = isCreateMode
		? [RoleCreatePermission]
		: [buildRoleReadPermission(roleName), buildRoleUpdatePermission(roleName)];
	const isSaveCheckEnabled = isCreateMode || canCheckRolePermissions;

	return (
		<div
			className={styles.createEditRolePage}
			data-testid="create-edit-role-page"
		>
			<div className={styles.createEditRolePageHeader}>
				<div className={styles.createEditRolePageHeaderLeft}>
					<Button
						size="md"
						variant="ghost"
						color="secondary"
						onClick={handleCancel}
						disabled={isSaving}
						disabledTooltip="Wait for the save to finish"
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
						{title}
					</Typography>
				</div>

				<div className={styles.createEditRolePageActions}>
					{hasUnsavedChanges && (
						<div className={styles.unsavedIndicator}>
							<span className={styles.unsavedDot} />
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="primary"
								as="span"
								textOverflow="wrap"
							>
								Unsaved changes
							</Typography>
						</div>
					)}
					<AuthZButton
						size="md"
						checks={saveChecks}
						authZEnabled={isSaveCheckEnabled}
						variant="solid"
						color="primary"
						onClick={handleSaveAndNavigate}
						loading={isSaving}
						disabled={!hasUnsavedChanges || hasJsonError}
						data-testid="save-button"
					>
						{isCreateMode ? 'Create role' : 'Save changes'}
					</AuthZButton>
				</div>
			</div>

			<AuthZGuardContent
				checks={canCheckRolePermissions ? [buildRoleReadPermission(roleName)] : []}
				fallbackOnLoading={
					<div
						className={styles.createEditRolePage}
						data-testid="role-editor-loading"
					>
						<Skeleton active paragraph={{ rows: 13 }} />
					</div>
				}
			>
				<>
					{isLoading && (
						<div
							className={styles.createEditRolePage}
							data-testid="role-editor-loading"
						>
							<Skeleton active paragraph={{ rows: 13 }} />
						</div>
					)}

					{loadError && (
						<ErrorInPlace
							error={loadError}
							height="auto"
							data-testid="role-load-error-banner"
							padding={0}
							bordered={true}
							className={styles.errorInPlaceContainer}
						/>
					)}

					{saveError && (
						<ErrorInPlace
							error={saveError}
							height="auto"
							data-testid="save-error-banner"
							padding={0}
							bordered={true}
							className={styles.errorInPlaceContainer}
						/>
					)}

					<div className={styles.createEditRolePageContent}>
						<div className={styles.createEditRolePageForm}>
							<div className={styles.formRow}>
								{isCreateMode ? (
									<div className={styles.formField}>
										<label htmlFor="role-name" className={styles.formLabel}>
											Name
										</label>
										<Input
											id="role-name"
											value={formData.name}
											onChange={(e): void => handleFormChange('name', e.target.value)}
											placeholder="my-custom-role"
											testId="role-name-input"
										/>
									</div>
								) : null}
								<div className={styles.formField}>
									<label htmlFor="role-description" className={styles.formLabel}>
										Description
									</label>
									<Input
										id="role-description"
										value={formData.description}
										onChange={(e): void =>
											handleFormChange('description', e.target.value)
										}
										placeholder="Custom role for the support team"
										testId="role-description-input"
									/>
								</div>
							</div>
						</div>

						<div className={styles.createEditRolePageDivider} />

						<PermissionEditor
							resources={resources}
							mode={editorMode}
							onModeChange={setEditorMode}
							onResourceChange={setResources}
							onJsonValidityChange={setHasJsonError}
							isLoading={isLoading}
							validationErrors={validationErrors}
						/>
					</div>
				</>
			</AuthZGuardContent>

			<AlertDialog
				open={isBlocked}
				title="Discard unsaved changes?"
				titleIcon={<SolidAlertTriangle size={14} color="#fdd600" />}
				confirmText="Discard"
				color="danger"
				cancelText="Keep editing"
				onConfirm={confirmNavigation}
				onCancel={cancelNavigation}
				testId="discard-changes-dialog"
			>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					{isCreateMode
						? 'This new role will not be created.'
						: 'Your unsaved changes will be lost.'}
				</Typography>
			</AlertDialog>
		</div>
	);
}

export default withAuthZPage(CreateEditRolePageContent, {
	checks: authzCheckFn,
	fallbackOnLoading: (
		<div className={styles.createEditRolePage} data-testid="role-editor-loading">
			<Skeleton active paragraph={{ rows: 13 }} />
		</div>
	),
});
