import { lazy, Suspense } from 'react';
import { lazyRetry } from 'utils/lazyWithRetries';

import type { CodeEditorProps } from './types';

import styles from './CodeEditor.module.scss';

const CodeEditorView = lazy(() => lazyRetry(() => import('./CodeEditorView')));

/** JSON, SQL and plain text editor. CodeMirror loads with the first one mounted. */
function CodeEditor({
	loading = <div className={styles.loading}>Loading...</div>,
	height = '100%',
	testId = 'code-editor',
	...props
}: CodeEditorProps): JSX.Element {
	return (
		<div className={styles.codeEditor} style={{ height }} data-testid={testId}>
			<Suspense fallback={loading}>
				<CodeEditorView {...props} />
			</Suspense>
		</div>
	);
}

export default CodeEditor;
