import { PipelineData } from 'types/api/pipeline/def';

import DeleteAction from '../TableActions/DeleteAction';
import EditAction from '../TableActions/EditAction';
import PreviewAction from './components/PreviewAction';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';

function PipelineActions({
	pipeline,
	editAction,
	deleteAction,
}: PipelineActionsProps): JSX.Element {
	return (
		<div className={listStyles.iconList}>
			<PreviewAction pipeline={pipeline} />
			<EditAction editAction={editAction} isPipelineAction />
			<DeleteAction deleteAction={deleteAction} isPipelineAction />
		</div>
	);
}

export interface PipelineActionsProps {
	pipeline: PipelineData;
	editAction: VoidFunction;
	deleteAction: VoidFunction;
}
export default PipelineActions;
