import { useCallback, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { hasOverride } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/chartQueries';
import { getQueryOverride } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolveSeriesAppearance';

import ConfigField from '../../../controls/ConfigField/ConfigField';
import type { ChartQueryView } from '../types';
import DefaultAppearanceRow from './DefaultAppearanceRow';
import QueryAppearanceRow from './QueryAppearanceRow';

import styles from './QueryAppearanceList.module.scss';

/** A longer list is cut to `COLLAPSED_ROWS`, so the sections below stay in reach. */
const MAX_ROWS = 5;
const COLLAPSED_ROWS = 4;

interface QueryAppearanceListProps {
	queries: ChartQueryView[];
	appearance: PanelChartAppearanceSlice;
	onEdit: (columnKey: string) => void;
}

/** Each query, then the panel's default; picking a row opens its appearance. */
function QueryAppearanceList({
	queries,
	appearance,
	onEdit,
}: QueryAppearanceListProps): JSX.Element {
	const [isExpanded, setIsExpanded] = useState(false);
	const expand = useCallback((): void => setIsExpanded(true), []);

	const visibleCount =
		isExpanded || queries.length <= MAX_ROWS ? queries.length : COLLAPSED_ROWS;
	const hidden = queries.slice(visibleCount);
	const customizedCount = hidden.filter((query) =>
		hasOverride(getQueryOverride(appearance, query)),
	).length;

	return (
		<ConfigField label="By query">
			<span className={styles.description}>
				Pick a query to give it its own look.
			</span>
			<div className={styles.rows} data-testid="query-appearance-list">
				{queries.slice(0, visibleCount).map((query) => (
					<QueryAppearanceRow
						key={query.columnKey}
						query={query}
						appearance={appearance}
						onEdit={onEdit}
					/>
				))}
				{hidden.length > 0 && (
					<Button
						size="md"
						type="button"
						variant="dashed"
						color="secondary"
						testId="query-appearance-show-more"
						onClick={expand}
					>
						{`Show ${hidden.length} more${
							customizedCount > 0 ? ` · ${customizedCount} customized` : ''
						}`}
					</Button>
				)}
				<DefaultAppearanceRow appearance={appearance} onEdit={onEdit} />
			</div>
		</ConfigField>
	);
}

export default QueryAppearanceList;
