import {
	type ChangeEvent,
	useCallback,
	useMemo,
	useRef,
	useState,
} from 'react';
import { Search, SquareArrowOutUpRight } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Spinner } from '@signozhq/ui/spinner';
import { useListNotificationTemplates } from 'api/generated/services/notificationtemplates';
import { NotificationtemplatetypesTemplateTypeDTO as TemplateType } from 'api/generated/services/sigNoz.schemas';
import ErrorEmptyState from 'components/Alerts/ErrorEmptyState';
import NoResultsEmptyState from 'components/Alerts/NoResultsEmptyState';
import type {
	SortState,
	TanStackTableHandle,
} from 'components/TanStackTableView/types';
import { useCreateAlertState } from 'container/CreateAlert/context';
import { NOTIFICATION_TEMPLATES_LIST_ROUTE } from 'pages/AlertList/NotificationTemplates/constants';
import type { NotificationTemplate } from 'pages/AlertList/NotificationTemplates/types';
import { filterTemplates } from 'pages/AlertList/NotificationTemplates/utils';
import { toAlertTypeDTO } from 'types/api/alerts/convert';
import { openInNewTab } from 'utils/navigation';

import TemplatesLibraryEmpty from './TemplatesLibraryEmpty';
import TemplatesLibraryTable from './TemplatesLibraryTable';
import { DEFAULT_TEMPLATE_SORT } from './templatesLibraryTable.utils';

import styles from './TemplatesLibraryDrawer.module.scss';

interface TemplatesLibraryProps {
	ruleBody: string;
	onApply: (template: NotificationTemplate) => void;
}

// A new tab keeps the rule being written.
const openTemplatesList = (): void =>
	openInNewTab(NOTIFICATION_TEMPLATES_LIST_ROUTE);

/** The rule's signal's templates to start the body from; SigNoz's as cards while the team has none. */
function TemplatesLibrary({
	ruleBody,
	onApply,
}: TemplatesLibraryProps): JSX.Element {
	const tableRef = useRef<TanStackTableHandle>(null);
	const [search, setSearch] = useState('');
	// Kept here so it survives a search with no matches, which unmounts the table.
	const [sort, setSort] = useState<SortState | null>(DEFAULT_TEMPLATE_SORT);
	const { alertType } = useCreateAlertState();
	const { data, isLoading, isError, refetch } = useListNotificationTemplates({
		alertType: toAlertTypeDTO(alertType),
	});

	const { all, hasCustom, managed } = useMemo(() => {
		const templates = data?.data ?? [];
		return {
			all: templates,
			hasCustom: templates.some(({ type }) => type === TemplateType.custom),
			managed: templates.filter(({ type }) => type === TemplateType.managed),
		};
	}, [data]);
	const matching = useMemo(() => filterTemplates(all, search), [all, search]);

	const onSearchChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>): void => {
			setSearch(event.target.value);
			tableRef.current?.goToPage(1);
		},
		[],
	);
	const clearSearch = useCallback((): void => setSearch(''), []);
	const onSort = useCallback((next: SortState | null): void => {
		setSort(next);
		tableRef.current?.goToPage(1);
	}, []);

	if (isLoading) {
		return (
			<div className={styles.state} data-testid="template-library-loading">
				<Spinner size="sm" />
			</div>
		);
	}
	if (isError) {
		return (
			<ErrorEmptyState
				title="Failed to load notification templates"
				onRefresh={refetch}
			/>
		);
	}
	if (!hasCustom) {
		return (
			<TemplatesLibraryEmpty
				suggestions={managed}
				ruleBody={ruleBody}
				onManage={openTemplatesList}
				onApply={onApply}
			/>
		);
	}
	return (
		<>
			<div className={styles.toolbar}>
				<div className={styles.search}>
					<Input
						value={search}
						onChange={onSearchChange}
						placeholder="Search for templates..."
						prefix={<Search size={14} />}
						testId="template-library-search"
					/>
				</div>
				<Button
					variant="solid"
					color="primary"
					size="md"
					suffix={<SquareArrowOutUpRight size={14} />}
					onClick={openTemplatesList}
					testId="template-library-manage"
				>
					Manage templates
				</Button>
			</div>
			{matching.length === 0 ? (
				<NoResultsEmptyState
					title="No matching templates"
					subtitle="No notification templates match your search. Try adjusting your search criteria."
					onClear={clearSearch}
					clearButtonText="Clear Search"
				/>
			) : (
				<TemplatesLibraryTable
					tableRef={tableRef}
					templates={matching}
					ruleBody={ruleBody}
					sort={sort}
					onSort={onSort}
					onApply={onApply}
				/>
			)}
		</>
	);
}

export default TemplatesLibrary;
