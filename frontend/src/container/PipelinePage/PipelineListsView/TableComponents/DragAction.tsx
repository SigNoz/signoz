import { GripVertical } from '@signozhq/icons';
import { Switch } from '@signozhq/ui/switch';

import { holdIconStyle } from '../config';
import listStyles from 'container/PipelinePage/PipelineListsView/PipelineListsView.module.scss';

function DragAction({ isEnabled, onChange }: DragActionProps): JSX.Element {
	return (
		<div className={listStyles.lastActionColumn}>
			<Switch
				color="primary"
				textPlacement="right"
				defaultValue={isEnabled}
				onChange={onChange}
				testId="pipeline-enabled-switch"
			/>
			<GripVertical size="lg" style={holdIconStyle} />
		</div>
	);
}

interface DragActionProps {
	isEnabled: boolean;
	onChange: (checked: boolean) => void;
}

export default DragAction;
