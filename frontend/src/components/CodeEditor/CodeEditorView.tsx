import {
	type CSSProperties,
	type KeyboardEvent,
	useCallback,
	useEffect,
	useMemo,
	useRef,
} from 'react';
import CodeMirror from '@uiw/react-codemirror';

import { baseExtensions } from './extensions/base';
import { jsonExtensions } from './extensions/json';
import { sqlExtensions } from './extensions/sql';
import type { CodeEditorProps } from './types';

import styles from './CodeEditor.module.scss';

type CodeEditorViewProps = Omit<
	CodeEditorProps,
	'height' | 'loading' | 'testId'
>;

// An editor shortcut such as Escape in the search panel must not also close the
// drawer around it.
function keepHandledKeys(event: KeyboardEvent): void {
	if (event.defaultPrevented) {
		event.stopPropagation();
	}
}

function CodeEditorView({
	value,
	onChange,
	language = 'text',
	readOnly = false,
	fontSize = 13,
	lineHeight = 20,
	fontFamily = 'Geist Mono',
	wrapLines = true,
	lineNumbers = true,
	folding = true,
	formatOnPaste = false,
	jsonSchema,
	snippets,
	canInsertSnippet,
	onErrorsChange,
	ariaLabel = 'Editor content',
}: CodeEditorViewProps): JSX.Element {
	const callbacks = useRef({ onChange, onErrorsChange, canInsertSnippet });
	useEffect(() => {
		callbacks.current = { onChange, onErrorsChange, canInsertSnippet };
	});

	// A new identity here makes react-codemirror rebuild the editor configuration.
	const handleChange = useCallback(
		(next: string): void => callbacks.current.onChange?.(next),
		[],
	);

	const extensions = useMemo(() => {
		const base = baseExtensions({
			readOnly,
			wrapLines,
			lineNumbers,
			folding,
			ariaLabel,
		});
		switch (language) {
			case 'json':
				return [
					...jsonExtensions({
						readOnly,
						formatOnPaste,
						schema: jsonSchema,
						snippets,
						canInsertSnippet: (before) =>
							callbacks.current.canInsertSnippet?.(before) ?? true,
						onErrors: (errors) => callbacks.current.onErrorsChange?.(errors),
					}),
					...base,
				];
			case 'sql':
				return [...sqlExtensions(), ...base];
			default:
				return base;
		}
	}, [
		language,
		readOnly,
		wrapLines,
		lineNumbers,
		folding,
		ariaLabel,
		formatOnPaste,
		jsonSchema,
		snippets,
	]);

	return (
		// eslint-disable-next-line jsx-a11y/no-static-element-interactions
		<div
			className={styles.view}
			style={
				{
					'--code-editor-font-size': `${fontSize}px`,
					'--code-editor-line-height': `${lineHeight}px`,
					'--code-editor-font-family': `'${fontFamily}', monospace`,
				} as CSSProperties
			}
			onKeyDown={keepHandledKeys}
		>
			<CodeMirror
				value={value}
				onChange={handleChange}
				readOnly={readOnly}
				extensions={extensions}
				height="100%"
				theme="none"
				basicSetup={false}
			/>
		</div>
	);
}

export default CodeEditorView;
