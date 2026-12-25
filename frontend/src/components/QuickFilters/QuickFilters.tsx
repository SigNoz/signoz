import { useMemo, useState } from 'react';
import {
	ArrowUpToLine,
	Frown,
	RefreshCw,
	Settings2 as SettingsIcon,
} from '@signozhq/icons';
import { Combobox, type ComboboxItemType } from '@signozhq/ui/combobox';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import classNames from 'classnames';
import OverlayScrollbar from 'components/OverlayScrollbar/OverlayScrollbar';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useApiMonitoringParams } from 'container/ApiMonitoring/queryParams';
import { useGetCurrentQuery } from 'hooks/queryBuilder/useGetCurrentQuery';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { useQueryBuilderSelector } from 'hooks/queryBuilder/useQueryBuilderSelector';
import { AuthZGuardContent } from 'lib/authz/components/AuthZGuard/AuthZGuardContent';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';
import {
	QuickFilterManagePermissions,
	QuickFilterReadPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/quick-filter.permissions';
import { isFunction } from 'lodash-es';
import {
	getActiveBuilder,
	getBuilderSlotKeyForQueryType,
	replaceBuilderBySlotKey,
} from 'lib/query/builderSlot';
import { Query } from 'types/api/queryBuilder/queryBuilderData';

import useActiveQueryIndex from './hooks/useActiveQueryIndex';
import CheckboxV2 from './FilterRenderers/Checkbox/v2/CheckboxFilterV2';
import Duration from './FilterRenderers/Duration/Duration';
import Slider from './FilterRenderers/Slider/Slider';
import useFilterConfig from './hooks/useFilterConfig';
import QuickFiltersSettings from './QuickFiltersSettings/QuickFiltersSettings';
import {
	FiltersType,
	IQuickFiltersConfig,
	IQuickFiltersProps,
	QuickFiltersSource,
} from './types';

import './QuickFilters.styles.scss';

const DEFAULT_CONFIG: IQuickFiltersConfig[] = [];

export default function QuickFilters(props: IQuickFiltersProps): JSX.Element {
	const {
		className,
		config = DEFAULT_CONFIG,
		handleFilterVisibilityChange,
		quickFilterSource,
		onFilterChange,
		onQuickFilterChange,
		showFilterCollapse = true,
		showQueryName = true,
		useFieldApis,
		savedViewsHeader,
	} = props;
	const savedFiltersSource =
		quickFilterSource === QuickFiltersSource.INFRA_MONITORING
			? undefined
			: quickFilterSource;
	const [isSettingsOpen, setIsSettingsOpen] = useState(false);
	const [params, setParams] = useApiMonitoringParams();
	const showIP = params.showIP ?? true;

	const {
		filterConfig,
		isDynamicFilters,
		customFilters,
		refetchCustomFilters,
		isCustomFiltersLoading,
	} = useFilterConfig({ savedFiltersSource, config });
	const {
		deniedPermissions: deniedSettingsPermissions,
		isLoading: isSettingsChecking,
	} = useAuthZ(QuickFilterManagePermissions, { enabled: isDynamicFilters });
	const isSettingsDisabled =
		isSettingsChecking || deniedSettingsPermissions.length > 0;

	const {
		lastUsedQuery,
		setLastUsedQuery,
		redirectWithQueryBuilderData,
		panelType,
	} = useQueryBuilder();
	const getCurrentQuery = useGetCurrentQuery();
	const queryNames = useQueryBuilderSelector(({ currentQuery }) =>
		currentQuery
			? getActiveBuilder(currentQuery).queryData?.map((query) => query.queryName)
			: undefined,
	);

	// Sync lastUsedQuery when queries change (e.g., after deletion)
	const validQueryIndex = useMemo(
		() => Math.min(lastUsedQuery || 0, (queryNames?.length || 1) - 1),
		[lastUsedQuery, queryNames?.length],
	);

	// Determine if we're in ListView mode
	const isListView = panelType === PANEL_TYPES.LIST;

	// Generate query options based on available queries
	const queryOptions = useMemo(() => {
		if (!queryNames) {
			return [];
		}

		return queryNames.map((queryName, index) => ({
			label: queryName || String.fromCharCode(65 + index),
			value: index,
		}));
	}, [queryNames]);

	const queryItems = useMemo<ComboboxItemType[]>(
		() =>
			queryOptions.map((option) => ({
				type: 'item',
				value: String(option.value),
				label: option.label,
			})),
		[queryOptions],
	);

	// Show dropdown in ListView only for TRACES_EXPLORER source
	const shouldShowDropdownInListView =
		isListView && quickFilterSource === QuickFiltersSource.TRACES_EXPLORER;

	// AI observability builds a single query in the row-level views, so there is
	// no query for the selector to switch between.
	const isAIObservabilityRowView =
		quickFilterSource === QuickFiltersSource.AI_OBSERVABILITY &&
		(isListView || panelType === PANEL_TYPES.TRACE);

	const activeQueryIndex = useActiveQueryIndex(quickFilterSource);

	// clear all the filters for the query which is in sync with filters
	const handleReset = (): void => {
		const currentQuery = getCurrentQuery();
		const activeBuilder = currentQuery
			? getActiveBuilder(currentQuery)
			: undefined;
		const activeQuery = activeBuilder?.queryData?.[activeQueryIndex];

		if (!activeBuilder || !activeQuery) {
			return;
		}

		const slotKey = getBuilderSlotKeyForQueryType(currentQuery.queryType);
		const preparedQuery: Query = replaceBuilderBySlotKey(currentQuery, slotKey, {
			...activeBuilder,
			queryData: activeBuilder.queryData.map((item, idx) => {
				if (idx !== activeQueryIndex) {
					return item;
				}

				return {
					...item,
					filter: {
						...item.filter,
						expression: '',
					},
					filters: {
						...item.filters,
						items: [],
						op: item.filters?.op || 'AND',
					},
				};
			}),
		});

		if (onFilterChange && isFunction(onFilterChange)) {
			onFilterChange(preparedQuery);
		} else {
			redirectWithQueryBuilderData(preparedQuery);
		}
	};

	const lastQueryName = showQueryName && queryNames?.[lastUsedQuery || 0];

	// In ListView, always show the 0th query's name; otherwise use the active query's name
	const displayedQueryName =
		isListView || isAIObservabilityRowView
			? showQueryName && queryNames?.[0]
			: lastQueryName;

	const handleQueryChange = (value: number): void => {
		setLastUsedQuery(value);
	};

	// Helpers to reduce cognitive complexity in main render
	const renderLeftActions = (): JSX.Element => (
		<section className="left-actions">
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="main"
				as="span"
				display="inline-block"
				minWidth={70}
				paddingLeft={4}
				textOverflow="visible"
			>
				{displayedQueryName ? 'Filters for' : 'Filters'}
			</Typography>
			{queryOptions.length > 1 &&
			!isAIObservabilityRowView &&
			(!isListView || shouldShowDropdownInListView) ? (
				<div className="select-box">
					<Combobox
						aria-label="Select a query"
						placeholder="Select a query"
						searchInputProps={{ placeholder: 'Search queries' }}
						items={queryItems}
						testId="quick-filters-query-select"
						value={String(validQueryIndex)}
						onChange={(value): void => {
							if (value !== undefined) {
								handleQueryChange(Number(value));
							}
						}}
					/>
				</div>
			) : (
				displayedQueryName && (
					<Tooltip
						title={`Filter currently in sync with query ${displayedQueryName}`}
					>
						<div className="sync-tag">
							<Typography
								variant="code"
								size="base"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="visible"
							>
								{displayedQueryName}
							</Typography>
						</div>
					</Tooltip>
				)
			)}
		</section>
	);

	const renderRightActions = (): JSX.Element => (
		<section className="right-actions">
			<Tooltip title="Reset All">
				<Button
					variant="ghost"
					color="secondary"
					size="sm"
					icon
					aria-label="Reset All"
					onClick={handleReset}
				>
					<RefreshCw size={14} />
				</Button>
			</Tooltip>
			{showFilterCollapse && handleFilterVisibilityChange && (
				<Tooltip title="Collapse Filters">
					<Button
						variant="ghost"
						color="secondary"
						size="sm"
						icon
						aria-label="Collapse Filters"
						onClick={handleFilterVisibilityChange}
					>
						<ArrowUpToLine style={{ rotate: '270deg' }} size={14} />
					</Button>
				</Tooltip>
			)}
			{isDynamicFilters &&
				(isSettingsDisabled ? (
					<AuthZButton
						checks={QuickFilterManagePermissions}
						variant="ghost"
						color="secondary"
						size="sm"
						icon
						aria-label="Settings"
						onClick={(): void => setIsSettingsOpen(true)}
						testId="settings-icon-container"
					>
						<SettingsIcon data-testid="settings-icon" size={14} />
					</AuthZButton>
				) : (
					<Tooltip title="Settings">
						<Button
							variant="ghost"
							color="secondary"
							size="sm"
							icon
							aria-label="Settings"
							aria-expanded={isSettingsOpen}
							onClick={(): void => setIsSettingsOpen(true)}
							testId="settings-icon-container"
						>
							<SettingsIcon data-testid="settings-icon" size={14} />
						</Button>
					</Tooltip>
				))}
		</section>
	);

	const renderContent = (): JSX.Element => (
		<>
			{quickFilterSource === QuickFiltersSource.API_MONITORING && (
				<div className="api-quick-filters-header">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						Show IP addresses
					</Typography>
					<Switch
						color="primary"
						textPlacement="right"
						value={showIP ?? true}
						testId="quick-filters-show-ip"
						onChange={(checked): void => {
							void logEvent('API Monitoring: Show IP addresses clicked', {
								showIP: checked,
							});
							setParams({ showIP: checked });
						}}
					/>
				</div>
			)}
			<section className="filters">
				{filterConfig.map((filter) => {
					switch (filter.type) {
						case FiltersType.DURATION:
							return (
								<Duration
									key={filter.attributeKey.key}
									quickFilterSource={quickFilterSource}
									filter={filter}
									onFilterChange={onFilterChange}
								/>
							);
						case FiltersType.SLIDER:
							return <Slider key={filter.attributeKey.key} />;
						default:
							return (
								<CheckboxV2
									key={filter.attributeKey.key}
									quickFilterSource={quickFilterSource}
									filter={filter}
									onFilterChange={onFilterChange}
									onQuickFilterChange={onQuickFilterChange}
									useFieldApis={useFieldApis}
								/>
							);
					}
				})}

				{filterConfig.length === 0 && (
					<div className="no-filters-container">
						<Frown size={16} />
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							No filters found
						</Typography>
					</div>
				)}
			</section>
		</>
	);

	const filtersSkeleton = (
		<div className="quick-filters-skeleton" data-testid="quick-filters-skeleton">
			{Array.from({ length: 5 }).map((_, index) => (
				// eslint-disable-next-line react/no-array-index-key
				<Skeleton.Input size="sm" width={236} active key={index} />
			))}
		</div>
	);

	const filtersContent = isCustomFiltersLoading ? (
		filtersSkeleton
	) : (
		<OverlayScrollbar>{renderContent()}</OverlayScrollbar>
	);

	return (
		<div className="quick-filters-container">
			<div className="quick-filters">
				{savedViewsHeader}
				{quickFilterSource !== QuickFiltersSource.INFRA_MONITORING && (
					<section className="header">
						{renderLeftActions()}
						{renderRightActions()}
					</section>
				)}

				{savedFiltersSource ? (
					<AuthZGuardContent
						checks={[QuickFilterReadPermission]}
						fallbackOnLoading={filtersSkeleton}
					>
						{filtersContent}
					</AuthZGuardContent>
				) : (
					filtersContent
				)}
			</div>
			<div
				className={classNames('quick-filters-settings-container', {
					'settings-open': isSettingsOpen,
				})}
			>
				<div
					className={classNames(
						'quick-filters-settings',
						{
							hidden: !isSettingsOpen,
						},
						className,
					)}
				>
					{isSettingsOpen && savedFiltersSource && (
						<QuickFiltersSettings
							savedFiltersSource={savedFiltersSource}
							setIsSettingsOpen={setIsSettingsOpen}
							customFilters={customFilters}
							refetchCustomFilters={refetchCustomFilters}
						/>
					)}
				</div>
			</div>
		</div>
	);
}
