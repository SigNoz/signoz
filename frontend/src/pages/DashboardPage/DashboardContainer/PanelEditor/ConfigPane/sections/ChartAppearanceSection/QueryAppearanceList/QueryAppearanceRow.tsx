import { useCallback } from 'react';
import { ChevronRight } from '@signozhq/icons';
import cx from 'classnames';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import { STACK_WIDE_FIELDS } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/constants';
import {
	getQueryOverride,
	resolveSeriesAppearance,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/resolveSeriesAppearance';
import { omit } from 'lodash-es';

import QueryLetter from '../../../controls/QueryLetter/QueryLetter';
import { NO_OVERRIDE_TEXT } from '../constants';
import { describeOverride } from '../describeOverride';
import type { ChartQueryView } from '../types';
import QuerySample from './QuerySample';

import styles from './QueryAppearanceList.module.scss';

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
	const summary = describeOverride(
		isStacked ? omit(override, STACK_WIDE_FIELDS) : override,
	);
	const handleClick = useCallback(
		(): void => onEdit(columnKey),
		[onEdit, columnKey],
	);

	return (
		<button
			type="button"
			className={styles.row}
			title={name}
			data-testid={`query-appearance-edit-${columnKey}`}
			onClick={handleClick}
		>
			<QueryLetter queryName={queryName} />
			<span className={styles.text}>
				<span className={styles.name}>{name}</span>
				<span
					className={cx(styles.summary, {
						[styles.customized]: summary !== NO_OVERRIDE_TEXT,
					})}
					data-testid={`query-appearance-summary-${columnKey}`}
				>
					{summary}
				</span>
			</span>
			<QuerySample
				appearance={resolveSeriesAppearance({ appearance, ...query })}
				color={color}
			/>
			<ChevronRight size={12} className={styles.chevron} aria-hidden />
		</button>
	);
}

export default QueryAppearanceRow;
