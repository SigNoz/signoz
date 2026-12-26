import DeleteAction from './TableActions/DeleteAction';
import EditAction from './TableActions/EditAction';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';

function ProcessorActions({
	editAction,
	deleteAction,
}: ProcessorActionsProps): JSX.Element {
	return (
		<div className={listStyles.iconList}>
			<EditAction editAction={editAction} isPipelineAction={false} />
			<DeleteAction deleteAction={deleteAction} isPipelineAction={false} />
		</div>
	);
}

export interface ProcessorActionsProps {
	editAction: VoidFunction;
	deleteAction: VoidFunction;
}
export default ProcessorActions;
