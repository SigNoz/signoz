import { useMemo } from 'react';
import MEditor, { EditorProps } from '@monaco-editor/react';
import { useIsDarkMode } from 'hooks/useDarkMode';

const DEFAULT_ON_CHANGE = (): void => {};

const DEFAULT_OPTIONS = {};

function Editor({
	value,
	language = 'yaml',
	onChange = DEFAULT_ON_CHANGE,
	readOnly = false,
	height = '40vh',
	options = DEFAULT_OPTIONS,
}: MEditorProps): JSX.Element {
	const isDarkMode = useIsDarkMode();

	const onChangeHandler = (newValue?: string): void => {
		if (readOnly) {
			return;
		}

		if (typeof newValue === 'string' && onChange) {
			onChange(newValue);
		}
	};

	const editorOptions = useMemo(
		() => ({ fontSize: 16, automaticLayout: true, readOnly, ...options }),
		[options, readOnly],
	);

	return (
		<MEditor
			theme={isDarkMode ? 'vs-dark' : 'vs-light'}
			language={language}
			value={value}
			options={editorOptions}
			height={height}
			onChange={onChangeHandler}
			data-testid="monaco-editor"
		/>
	);
}

interface MEditorProps {
	value: string;
	language?: string;
	onChange?: (value: string) => void;
	readOnly?: boolean;
	height?: string;
	options?: EditorProps['options'];
}

export default Editor;
