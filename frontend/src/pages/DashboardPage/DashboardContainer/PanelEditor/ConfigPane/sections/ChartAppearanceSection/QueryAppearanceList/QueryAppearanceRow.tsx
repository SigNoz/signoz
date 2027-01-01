import { useCallback } from 'react';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { STACK_WIDE_FIELDS } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/constants';
import {
	getQueryOverride,
	resolveSeriesAppearance,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolveSeriesAppearance';
import { omit } from 'lodash-es';

import QueryLetter from '../../../controls/QueryLetter/QueryLetter';
import { NO_OVERRIDE_TEXT } from '../constants';
import { describeAppearance } from '../describeAppearance';
import type { ChartQueryView } from '../types';
import AppearanceRow from './AppearanceRow';

interface QueryAppearanceRowProps {
	query: ChartQueryView;
	appearance: PanelChartAppearanceSlice;
	onEdit: (columnKey: string) => void;
}

/** One query, how it differs from the panel, and a sample of its line. */
function QueryAppearanceRow({
	query,
	appearance,
	onEdit,
}: QueryAppearanceRowProps): JSX.Element {
	const { columnKey, queryName, name, color, isStacked } = query;
	const override = getQueryOverride(appearance, query) ?? {};
	const summary = describeAppearance(
		isStacked ? omit(override, STACK_WIDE_FIELDS) : override,
		NO_OVERRIDE_TEXT,
	);
	const handleClick = useCallback(
		(): void => onEdit(columnKey),
		[onEdit, columnKey],
	);

	return (
		<AppearanceRow
			marker={<QueryLetter queryName={queryName} />}
			name={name}
			summary={summary}
			isCustomized={summary !== NO_OVERRIDE_TEXT}
			appearance={resolveSeriesAppearance({ appearance, ...query })}
			color={color}
			testId={`query-appearance-edit-${columnKey}`}
			summaryTestId={`query-appearance-summary-${columnKey}`}
			onClick={handleClick}
		/>
	);
}

export default QueryAppearanceRow;
