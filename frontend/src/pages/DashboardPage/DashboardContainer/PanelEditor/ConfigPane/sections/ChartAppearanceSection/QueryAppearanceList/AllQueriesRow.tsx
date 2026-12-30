import { useCallback } from 'react';
import { Layers } from '@signozhq/icons';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import {
	ALL_QUERIES_KEY,
	ALL_QUERIES_NAME,
	PANEL_DEFAULT_TEXT,
} from '../constants';
import { describeAppearance } from '../describeAppearance';
import AppearanceRow from './AppearanceRow';

import styles from './QueryAppearanceList.module.scss';

interface AllQueriesRowProps {
	appearance: PanelChartAppearanceSlice;
	onEdit: (columnKey: string) => void;
}

/** The look a query has until it is given its own. */
function AllQueriesRow({
	appearance,
	onEdit,
}: AllQueriesRowProps): JSX.Element {
	const handleClick = useCallback((): void => onEdit(ALL_QUERIES_KEY), [onEdit]);

	return (
		<AppearanceRow
			marker={
				<span className={styles.allMarker}>
					<Layers size={14} aria-hidden />
				</span>
			}
			name={ALL_QUERIES_NAME}
			summary={describeAppearance(appearance, PANEL_DEFAULT_TEXT)}
			appearance={appearance}
			testId="all-queries-appearance-edit"
			summaryTestId="all-queries-appearance-summary"
			onClick={handleClick}
		/>
	);
}

export default AllQueriesRow;
