import type { ReactNode } from 'react';
import { ChevronRight } from '@signozhq/icons';
import cx from 'classnames';
import type { PanelChartAppearanceSlice } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';

import QuerySample from './QuerySample';

import styles from './QueryAppearanceList.module.scss';

interface AppearanceRowProps {
	/** Shown before the name. */
	marker: ReactNode;
	name: string;
	summary: string;
	isCustomized?: boolean;
	/** What the sample line is drawn with. */
	appearance: PanelChartAppearanceSlice;
	color?: string;
	testId: string;
	summaryTestId: string;
	onClick: () => void;
}

/** A name, what its appearance is, and a sample of its line. */
function AppearanceRow({
	marker,
	name,
	summary,
	isCustomized,
	appearance,
	color,
	testId,
	summaryTestId,
	onClick,
}: AppearanceRowProps): JSX.Element {
	return (
		<button
			type="button"
			className={styles.row}
			title={name}
			data-testid={testId}
			onClick={onClick}
		>
			{marker}
			<span className={styles.text}>
				<span className={styles.name}>{name}</span>
				<span
					className={cx(styles.summary, { [styles.customized]: isCustomized })}
					data-testid={summaryTestId}
				>
					{summary}
				</span>
			</span>
			<QuerySample appearance={appearance} color={color} />
			<ChevronRight size={12} className={styles.chevron} aria-hidden />
		</button>
	);
}

export default AppearanceRow;
