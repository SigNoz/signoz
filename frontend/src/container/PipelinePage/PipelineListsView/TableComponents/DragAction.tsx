import { GripVertical } from '@signozhq/icons';
import { Switch } from '@signozhq/ui/switch';
import DragHandle from 'components/DraggableTableRow/DragHandle';

import { holdIconStyle } from '../config';
import { LastActionColumn } from '../styles';

function DragAction({ isEnabled, onChange }: DragActionProps): JSX.Element {
	return (
		<LastActionColumn>
			<Switch
				color="primary"
				textPlacement="right"
				defaultValue={isEnabled}
				onChange={onChange}
				testId="pipeline-enabled-switch"
			/>
			<DragHandle>
				<GripVertical size="lg" style={holdIconStyle} />
			</DragHandle>
		</LastActionColumn>
	);
}

interface DragActionProps {
	isEnabled: boolean;
	onChange: (checked: boolean) => void;
}

export default DragAction;
