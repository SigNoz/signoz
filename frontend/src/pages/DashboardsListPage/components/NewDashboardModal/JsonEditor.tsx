import { useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Maximize2 } from '@signozhq/icons';
import CodeEditor from 'components/CodeEditor';

import styles from './NewDashboardModal.module.scss';

interface Props {
	value: string;
	onChange?: (value: string) => void;
	readOnly?: boolean;
	height?: string;
}

// JSON editor with a one-click "expand" into an extra-wide modal for easier
// editing/review. The expanded editor shares the same value, so edits persist.
function JsonEditor({
	value,
	onChange,
	readOnly = false,
	height = '38vh',
}: Props): JSX.Element {
	const [expanded, setExpanded] = useState(false);

	const renderEditor = (editorHeight: string): JSX.Element => (
		<CodeEditor
			language="json"
			height={editorHeight}
			value={value}
			onChange={onChange}
			readOnly={readOnly}
			fontSize={14}
			lineHeight={19}
			fontFamily="Space Mono"
			wrapLines={false}
		/>
	);

	return (
		<div className={styles.editorWrap}>
			<div className={styles.expandBtn}>
				<Button
					variant="ghost"
					color="secondary"
					size="sm"
					icon
					aria-label="Expand editor"
					testId="json-editor-expand"
					onClick={(): void => setExpanded(true)}
				>
					<Maximize2 size={14} />
				</Button>
			</div>
			<div className={styles.editor}>{renderEditor(height)}</div>

			<Dialog
				title={readOnly ? 'Preview JSON' : 'Edit JSON'}
				open={expanded}
				width="extra-wide"
				onClose={(): void => setExpanded(false)}
			>
				<div className={styles.editorExpanded}>{renderEditor('70vh')}</div>
			</Dialog>
		</div>
	);
}

export default JsonEditor;
