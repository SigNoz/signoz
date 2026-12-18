import { useMemo } from 'react';
import { Button } from '@signozhq/ui/button';
import { Progress } from '@signozhq/ui/progress';
import { Typography } from '@signozhq/ui/typography';
import TanStackTable from 'components/TanStackTableView';
import type { TableColumnDef } from 'components/TanStackTableView/types';

import PatternSparkline from './PatternSparkline';
import { PatternRow } from './types';
import { formatPatternCount, formatPatternShare } from './utils';

import styles from './LogsPatternsView.module.scss';

export function usePatternColumns(
	onShowLogs: (template: string) => void,
	onDropLogs: (template: string) => void,
): TableColumnDef<PatternRow>[] {
	return useMemo(
		(): TableColumnDef<PatternRow>[] => [
			{
				id: 'count',
				header: 'Count',
				accessorKey: 'count',
				width: { fixed: 120 },
				cell: ({ row }): JSX.Element => (
					<TanStackTable.Text data-testid={`pattern-count-${row.id}`}>
						{formatPatternCount(row.count)}
					</TanStackTable.Text>
				),
			},
			{
				id: 'share',
				header: 'Share',
				accessorKey: 'percent',
				width: { fixed: 140 },
				cell: ({ row }): JSX.Element => (
					<div className={styles.share}>
						<TanStackTable.Text data-testid={`pattern-share-${row.id}`}>
							{formatPatternShare(row.percent)}
						</TanStackTable.Text>
						<Progress
							percent={row.percent}
							color="primary"
							aria-label="Share of logs"
						/>
					</div>
				),
			},
			{
				id: 'trend',
				header: 'Trend',
				width: { fixed: 150 },
				cell: ({ row }): JSX.Element => (
					<PatternSparkline trend={row.trend} testId={`pattern-trend-${row.id}`} />
				),
			},
			{
				id: 'pattern',
				header: 'Pattern',
				accessorKey: 'pattern',
				width: { min: 320 },
				cell: ({ row }): JSX.Element =>
					row.pattern ? (
						<div className={styles.patternCell}>
							<span
								className={styles.template}
								data-testid={`pattern-template-${row.id}`}
							>
								{row.pattern}
							</span>
							<Button
								variant="link"
								color="primary"
								size="sm"
								onClick={(): void => onShowLogs(row.pattern)}
								testId={`pattern-show-logs-${row.id}`}
								aria-label={`Show logs of pattern ${row.pattern}`}
							>
								Show logs
							</Button>
							<Button
								variant="link"
								color="danger"
								size="sm"
								onClick={(): void => onDropLogs(row.pattern)}
								testId={`pattern-drop-logs-${row.id}`}
								aria-label={`Drop logs of pattern ${row.pattern}`}
							>
								Drop logs
							</Button>
						</div>
					) : (
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="tertiary"
							as="span"
							textOverflow="wrap"
							data-testid={`pattern-template-${row.id}`}
						>
							Unknown pattern
						</Typography>
					),
			},
		],
		[onShowLogs, onDropLogs],
	);
}
