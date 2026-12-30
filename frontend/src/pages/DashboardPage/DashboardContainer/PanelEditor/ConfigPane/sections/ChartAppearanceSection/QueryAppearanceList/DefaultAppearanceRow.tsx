import { useCallback } from 'react';
import { Layers } from '@signozhq/icons';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import {
	DEFAULT_APPEARANCE_KEY,
	DEFAULT_APPEARANCE_NAME,
	PANEL_DEFAULT_TEXT,
} from '../constants';
import { describeAppearance } from '../describeAppearance';
import AppearanceRow from './AppearanceRow';

import styles from './QueryAppearanceList.module.scss';

interface DefaultAppearanceRowProps {
	appearance: PanelChartAppearanceSlice;
	onEdit: (columnKey: string) => void;
}

/** The look a query has until it is given its own. */
function DefaultAppearanceRow({
	appearance,
	onEdit,
}: DefaultAppearanceRowProps): JSX.Element {
	const handleClick = useCallback(
		(): void => onEdit(DEFAULT_APPEARANCE_KEY),
		[onEdit],
	);

	return (
		<AppearanceRow
			marker={
				<span className={styles.defaultMarker}>
					<Layers size={14} aria-hidden />
				</span>
			}
			name={DEFAULT_APPEARANCE_NAME}
			summary={describeAppearance(appearance, PANEL_DEFAULT_TEXT)}
			appearance={appearance}
			testId="default-appearance-edit"
			summaryTestId="default-appearance-summary"
			onClick={handleClick}
		/>
	);
}

export default DefaultAppearanceRow;
