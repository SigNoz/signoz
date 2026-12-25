import { useState } from 'react';
import { Pagination } from '@signozhq/ui/pagination';
import TanStackTable from 'components/TanStackTableView';
import Empty from 'periscope/components/Empty/Empty';
import { HistoryData, Pipeline } from 'types/api/pipeline/def';

import pageStyles from 'container/PipelinePage/PipelinePage.module.scss';
import { HISTORY_PAGE_SIZE } from '../config';
import { changeHistoryColumns } from './table.config';
import styles from './ChangeHistory.module.scss';

function ChangeHistory({ pipelineData }: ChangeHistoryProps): JSX.Element {
	const [page, setPage] = useState(1);
	const history = pipelineData?.history ?? [];
	const currentPage = Math.min(
		page,
		Math.max(1, Math.ceil(history.length / HISTORY_PAGE_SIZE)),
	);

	return (
		<div className={pageStyles.historyTableWrapper}>
			{history.length === 0 ? (
				<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
			) : (
				<TanStackTable<HistoryData>
					columns={changeHistoryColumns}
					data={history.slice(
						(currentPage - 1) * HISTORY_PAGE_SIZE,
						currentPage * HISTORY_PAGE_SIZE,
					)}
					getRowKey={(row): string => row.id}
					getRowTestId={(): string => 'change-history-row'}
					disableVirtualScroll
					className={styles.table}
				/>
			)}
			{history.length > HISTORY_PAGE_SIZE && (
				<div className={styles.pagination}>
					<Pagination
						testId="change-history-pagination"
						current={currentPage}
						pageSize={HISTORY_PAGE_SIZE}
						total={history.length}
						onPageChange={setPage}
					/>
				</div>
			)}
		</div>
	);
}

interface ChangeHistoryProps {
	pipelineData: Pipeline;
}

export default ChangeHistory;
