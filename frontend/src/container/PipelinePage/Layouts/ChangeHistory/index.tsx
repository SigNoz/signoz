import type { HTMLAttributes } from 'react';
import { Table } from 'antd';
import { Pipeline } from 'types/api/pipeline/def';

import { changeHistoryColumns } from '../../PipelineListsView/config';
import { historyPagination } from '../config';
import pageStyles from 'container/PipelinePage/PipelinePage.module.scss';

function ChangeHistory({ pipelineData }: ChangeHistoryProps): JSX.Element {
	return (
		<div className={pageStyles.historyTableWrapper}>
			<Table
				columns={changeHistoryColumns}
				dataSource={pipelineData?.history ?? []}
				rowKey="id"
				pagination={historyPagination}
				onRow={(): HTMLAttributes<HTMLElement> & { 'data-testid': string } => ({
					'data-testid': 'change-history-row',
				})}
			/>
		</div>
	);
}

interface ChangeHistoryProps {
	pipelineData: Pipeline;
}

export default ChangeHistory;
