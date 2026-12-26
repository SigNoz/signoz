import { ActionMode } from 'types/api/pipeline/def';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';

function ModeAndConfiguration({
	isActionMode,
	version,
}: ModeAndConfigurationType): JSX.Element {
	const actionMode = isActionMode === ActionMode.Editing;

	return (
		<div className={listStyles.modeAndConfig}>
			Mode: <span>{actionMode ? 'Editing' : 'Viewing'}</span>
			<div>Configuration Version: {version}</div>
		</div>
	);
}

export interface ModeAndConfigurationType {
	isActionMode: string;
	version: string | number;
}

export default ModeAndConfiguration;
