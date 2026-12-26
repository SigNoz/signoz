import { useCallback, useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Filter } from '@signozhq/icons';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Button } from '@signozhq/ui/button';
import getLocalStorageKey from 'api/browser/localstorage/get';
import setLocalStorageApi from 'api/browser/localstorage/set';
import HeaderRightSection from 'components/HeaderRightSection/HeaderRightSection';
import QuickFiltersLayout from 'components/QuickFilters/QuickFiltersLayout/QuickFiltersLayout';
import { useSignalFieldApis } from 'components/QuickFilters/hooks/useSignalFieldApis';
import { QuickFiltersSource } from 'components/QuickFilters/types';
import RouteTab from 'components/RouteTab';
import { LOCALSTORAGE } from 'constants/localStorage';
import RightToolbarActions from 'container/QueryBuilder/components/ToolbarActions/RightToolbarActions';
import ResourceAttributesFilterV2 from 'container/ResourceAttributeFilterV2/ResourceAttributesFilterV2';
import Toolbar from 'container/Toolbar/Toolbar';
import { useRunQueryWithFilterItems } from 'hooks/queryBuilder/useRunQueryWithFilterItems';
import { useAppPathname } from 'lib/router/useAppPathname';
import { isNull } from 'lodash-es';

import { getRoutes } from './config';
import { useAllErrorsQueryState } from './QueryStateContext';

import './AllErrors.styles.scss';

function AllErrors(): JSX.Element {
	const pathname = useAppPathname();
	const { t } = useTranslation();
	const routes = useMemo(() => getRoutes(t), [t]);
	const handleRunQuery = useRunQueryWithFilterItems();
	const queryClient = useQueryClient();

	const isLoadingQueries = useAllErrorsQueryState((s) => s.isFetching);
	const setIsCancelled = useAllErrorsQueryState((s) => s.setIsCancelled);
	const handleCancelQuery = useCallback(() => {
		queryClient.cancelQueries({
			queryKey: ['getAllErrors'],
		});
		queryClient.cancelQueries({
			queryKey: ['getErrorCounts'],
		});
		setIsCancelled(true);
	}, [queryClient, setIsCancelled]);

	const [showFilters, setShowFilters] = useState<boolean>(() => {
		const localStorageValue = getLocalStorageKey(
			LOCALSTORAGE.SHOW_EXCEPTIONS_QUICK_FILTERS,
		);
		if (!isNull(localStorageValue)) {
			return localStorageValue === 'true';
		}
		return true;
	});

	const handleFilterVisibilityChange = (): void => {
		setLocalStorageApi(
			LOCALSTORAGE.SHOW_EXCEPTIONS_QUICK_FILTERS,
			String(!showFilters),
		);
		setShowFilters((prev) => !prev);
	};

	const quickFilterFieldApis = useSignalFieldApis();

	return (
		<QuickFiltersLayout
			className="all-errors-page"
			contentClassName="all-errors-right-section"
			showFilters={showFilters}
			onToggleFilters={handleFilterVisibilityChange}
			quickFilterProps={{
				className: 'qf-exceptions',
				quickFilterSource: QuickFiltersSource.EXCEPTIONS,
				useFieldApis: quickFilterFieldApis,
			}}
		>
			<Toolbar
				showAutoRefresh={false}
				leftActions={
					!showFilters ? (
						<Tooltip title="Show Filters">
							<Button
								icon
								aria-label="Show Filters"
								variant="outlined"
								color="secondary"
								size="md"
								onClick={handleFilterVisibilityChange}
							>
								<Filter size="md" />
							</Button>
						</Tooltip>
					) : undefined
				}
				rightActions={
					<div className="right-toolbar-actions-container">
						<RightToolbarActions
							onStageRunQuery={handleRunQuery}
							isLoadingQueries={isLoadingQueries}
							handleCancelQuery={handleCancelQuery}
						/>
						<HeaderRightSection
							enableAnnouncements={false}
							enableShare
							enableFeedback
						/>
					</div>
				}
			/>
			<ResourceAttributesFilterV2 />
			<div className="all-errors-tabs">
				<RouteTab routes={routes} activeKey={pathname} showRightSection={false} />
			</div>
		</QuickFiltersLayout>
	);
}

export default AllErrors;
