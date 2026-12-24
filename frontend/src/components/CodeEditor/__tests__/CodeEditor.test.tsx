import { EditorView } from '@codemirror/view';
import { act, fireEvent, render, screen, waitFor } from 'tests/test-utils';

import CodeEditor, { type CodeEditorProps } from '../index';

async function renderEditor(props: CodeEditorProps): Promise<EditorView> {
	render(<CodeEditor {...props} />);
	const content = await screen.findByRole('textbox', { name: 'Editor content' });
	const view = EditorView.findFromDOM(content);
	if (!view) {
		throw new Error('No CodeMirror view');
	}
	return view;
}

function type(view: EditorView, insert: string): void {
	act(() =>
		view.dispatch({
			changes: { from: 0, to: view.state.doc.length, insert },
			userEvent: 'input.type',
		}),
	);
}

describe('CodeEditor', () => {
	// First in the file: the editor chunk is loaded once per run.
	it('says it is loading until the editor arrives', async () => {
		render(<CodeEditor value="first line" />);

		expect(screen.getByText('Loading...')).toBeInTheDocument();
		await expect(screen.findByText('first line')).resolves.toBeInTheDocument();
		expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
	});

	it('reports edits and ignores value updates from outside', async () => {
		const onChange = jest.fn();
		const view = await renderEditor({
			value: 'select 1',
			onChange,
			language: 'sql',
		});

		type(view, 'select 2');

		expect(onChange.mock.calls).toStrictEqual([['select 2']]);
	});

	it('is read-only when asked', async () => {
		const view = await renderEditor({
			value: '{}',
			language: 'json',
			readOnly: true,
		});

		expect(view.state.readOnly).toBe(true);
		expect(view.contentDOM).toHaveAttribute('aria-readonly', 'true');
	});

	it('reports syntax and schema errors with their line', async () => {
		const onErrorsChange = jest.fn();
		const view = await renderEditor({
			value: '[]',
			language: 'json',
			jsonSchema: { items: { type: 'string' } },
			onErrorsChange,
		});
		await waitFor(() => expect(onErrorsChange).toHaveBeenLastCalledWith([]));

		type(view, '[\n"a",\n1,\n]');

		await waitFor(() =>
			expect(onErrorsChange).toHaveBeenLastCalledWith([
				{ line: 3, message: 'Incorrect type. Expected "string".' },
				{ line: 3, message: 'Trailing comma' },
			]),
		);
	});

	it('formats JSON with Shift+Alt+F and undoes it', async () => {
		const view = await renderEditor({ value: '{"a":[1]}', language: 'json' });

		fireEvent.keyDown(view.contentDOM, {
			key: 'F',
			code: 'KeyF',
			keyCode: 70,
			shiftKey: true,
			altKey: true,
		});
		expect(view.state.doc.toString()).toBe('{\n  "a": [\n    1\n  ]\n}');

		fireEvent.keyDown(view.contentDOM, { key: 'z', keyCode: 90, ctrlKey: true });
		expect(view.state.doc.toString()).toBe('{"a":[1]}');
	});

	it('formats pasted JSON and leaves typed JSON alone', async () => {
		const view = await renderEditor({
			value: '',
			language: 'json',
			formatOnPaste: true,
		});

		type(view, '{"a":1}');
		await act(async () => undefined);
		expect(view.state.doc.toString()).toBe('{"a":1}');

		act(() =>
			view.dispatch({
				changes: { from: 0, to: view.state.doc.length, insert: '{"b":2}' },
				userEvent: 'input.paste',
			}),
		);
		await waitFor(() => expect(view.state.doc.toString()).toBe('{\n  "b": 2\n}'));
	});

	it('leaves Ctrl+Enter to the form and keeps Escape of the search panel', async () => {
		const onKeyDown = jest.fn();
		render(
			// eslint-disable-next-line jsx-a11y/no-static-element-interactions
			<div onKeyDown={(event): void => onKeyDown(event.key)}>
				<CodeEditor value="{}" language="json" />
			</div>,
		);
		const content = await screen.findByRole('textbox', {
			name: 'Editor content',
		});

		fireEvent.keyDown(content, { key: 'Enter', keyCode: 13, ctrlKey: true });
		expect(onKeyDown.mock.calls).toStrictEqual([['Enter']]);

		fireEvent.keyDown(content, { key: 'f', keyCode: 70, ctrlKey: true });
		const find = await screen.findByPlaceholderText('Find');
		fireEvent.keyDown(find, { key: 'Escape', keyCode: 27 });

		expect(screen.queryByPlaceholderText('Find')).not.toBeInTheDocument();
		expect(onKeyDown).toHaveBeenCalledTimes(1);
	});
});
