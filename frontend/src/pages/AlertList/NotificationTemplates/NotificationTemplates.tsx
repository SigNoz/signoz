import { useListNotificationTemplates } from 'api/generated/services/notificationtemplates';
import { useMemo } from 'react';
import { Plus, Search } from '@signozhq/icons';
import { Badge } from '@signozhq/ui/badge';
import { Input } from '@signozhq/ui/input';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Typography } from '@signozhq/ui/typography';
import ErrorEmptyState from 'components/Alerts/ErrorEmptyState';
import NoResultsEmptyState from 'components/Alerts/NoResultsEmptyState';
import { sortByColumn } from 'components/Alerts/utils';
import TanStackTable, { ColumnSelector } from 'components/TanStackTableView';
import { useTableParams } from 'components/TanStackTableView/useTableParams';
import ROUTES from 'constants/routes';
import { useUrlSearchState } from 'hooks/useUrlSearchState';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import PermissionDeniedCallout from 'lib/authz/components/PermissionDeniedCallout/PermissionDeniedCallout';
import { useAuthZDisabled } from 'lib/authz/hooks/useAuthZDisabled/useAuthZDisabled';
import { navigate } from 'lib/router/navigation';
import { useTimezone } from 'providers/Timezone';

import DeleteTemplateDialog from './components/DeleteTemplateDialog/DeleteTemplateDialog';
import TemplatesEmptyState from './components/TemplatesEmptyState/TemplatesEmptyState';
import {
	COLUMN_STORAGE_KEY,
	TEMPLATE_CREATE_CHECKS,
	TEMPLATE_LIST_CHECKS,
	TEMPLATE_SEARCH_KEY,
	TEMPLATES_TABLE_QUERY_PARAMS,
} from './constants';
import { useTemplateDelete } from './hooks/useTemplateDelete';
import styles from './NotificationTemplates.module.scss';
import { getTemplateColumns } from './table.config';
import type { NotificationTemplate } from './types';
import { filterTemplates, getTemplateSortValue, openTemplate } from './utils';

const openCreate = (): void => navigate(ROUTES.NOTIFICATION_TEMPLATES_NEW);
const getRowId = (template: NotificationTemplate): string => template.id;
const getRowTestId = (template: NotificationTemplate): string =>
	`template-row-${template.id}`;
const openRow = (template: NotificationTemplate): void =>
	openTemplate(template.id);
const openRowInNewTab = (template: NotificationTemplate): void =>
	openTemplate(template.id, { newTab: true });

function NotificationTemplates(): JSX.Element {
	const { formatTimezoneAdjustedTimestamp } = useTimezone();
	const listLock = useAuthZDisabled(TEMPLATE_LIST_CHECKS);
	const { searchText, handleSearchChange, clearSearch } =
		useUrlSearchState(TEMPLATE_SEARCH_KEY);

	const { data, isLoading, isError, refetch } = useListNotificationTemplates(
		undefined,
		{ query: { enabled: !listLock.disabled } },
	);
	const templates = useMemo(() => data?.data ?? [], [data]);
	const { orderBy } = useTableParams(TEMPLATES_TABLE_QUERY_PARAMS, {
		cleanupOnUnmount: true,
	});
	const visibleTemplates = useMemo(
		() =>
			sortByColumn(
				filterTemplates(templates, searchText),
				orderBy,
				getTemplateSortValue,
			),
		[templates, searchText, orderBy],
	);

	const deletion = useTemplateDelete();
	const columns = useMemo(
		() => getTemplateColumns(formatTimezoneAdjustedTimestamp, deletion.onRequest),
		[formatTimezoneAdjustedTimestamp, deletion.onRequest],
	);

	const renderContent = (): JSX.Element => {
		if (isError) {
			return (
				<ErrorEmptyState
					title="Failed to load notification templates"
					onRefresh={refetch}
				/>
			);
		}
		if (!isLoading && templates.length === 0) {
			return <TemplatesEmptyState onCreate={openCreate} />;
		}
		if (!isLoading && visibleTemplates.length === 0) {
			return (
				<NoResultsEmptyState
					title="No matching templates"
					subtitle="No notification templates match your search. Try adjusting your search criteria."
					onClear={clearSearch}
					clearButtonText="Clear Search"
				/>
			);
		}
		return (
			<TanStackTable<NotificationTemplate>
				data={visibleTemplates}
				columns={columns}
				isLoading={isLoading}
				getRowKey={getRowId}
				getItemKey={getRowId}
				getRowTestId={getRowTestId}
				onRowClick={openRow}
				onRowClickNewTab={openRowInNewTab}
				enableQueryParams={TEMPLATES_TABLE_QUERY_PARAMS}
				columnStorageKey={COLUMN_STORAGE_KEY}
				enableAlternatingRowColors
				disableVirtualScroll
				plainTextCellLineClamp={1}
				testId="templates-table"
			/>
		);
	};

	return (
		<div className={styles.container} data-testid="notification-templates">
			{deletion.template && (
				<DeleteTemplateDialog
					name={deletion.template.name}
					onConfirm={deletion.onConfirm}
					onCancel={deletion.onCancel}
				/>
			)}
			<header className={styles.headerBand}>
				<div className={styles.commandHeader}>
					<div className={styles.headingBlock}>
						<Typography
							variant="label"
							size="large"
							weight="medium"
							color="main"
							as="h1"
							marginY={4}
							textOverflow="ellipsis"
						>
							All notification templates
						</Typography>
						{isLoading && <Skeleton.Input size="sm" width={24} />}
						{data && (
							<Badge variant="solid" color="secondary" testId="templates-count">
								{templates.length}
							</Badge>
						)}
					</div>
					<div className={styles.grow} />
					{templates.length > 0 && (
						<ColumnSelector
							columns={columns}
							storageKey={COLUMN_STORAGE_KEY}
							testId="templates-columns"
						/>
					)}
					<AuthZButton
						checks={TEMPLATE_CREATE_CHECKS}
						variant="solid"
						color="primary"
						size="sm"
						prefix={<Plus size={14} />}
						onClick={openCreate}
						testId="templates-create"
					>
						New Template
					</AuthZButton>
				</div>
				<div className={styles.searchInput}>
					<Input
						placeholder="Search by name or description"
						value={searchText}
						onChange={handleSearchChange}
						disabled={listLock.disabled}
						disabledTooltip={listLock.disabledTooltip}
						suffix={<Search size={14} className={styles.searchIcon} />}
						testId="templates-search"
					/>
				</div>
			</header>

			<div className={styles.tableContainer}>
				<AuthZGuardContent
					checks={TEMPLATE_LIST_CHECKS}
					fallback={({ deniedPermissions }): JSX.Element => (
						<PermissionDeniedCallout
							deniedPermissions={deniedPermissions}
							className={styles.guardInset}
						/>
					)}
					fallbackOnLoading={
						<div className={styles.guardInset}>
							<Skeleton active paragraph={{ rows: 6 }} />
						</div>
					}
				>
					{renderContent()}
				</AuthZGuardContent>
			</div>
		</div>
	);
}

export default NotificationTemplates;
