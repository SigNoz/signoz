import { EditorView } from '@codemirror/view';
import { waitFor } from 'storybook/test';

// The first editor on a page loads CodeMirror itself, which takes a while on a
// cold cache.
const EDITOR_LOAD = { timeout: 20_000 };

/** The first code editor under `root`, once it has painted `text`. */
export const findCodeEditor = (
	root: ParentNode = document,
	text: string | RegExp = /\S/,
): Promise<HTMLElement> =>
	waitFor(() => {
		const content = root.querySelector<HTMLElement>('.cm-content');
		const lines = content?.textContent ?? '';
		const painted =
			typeof text === 'string' ? lines.includes(text) : text.test(lines);

		if (!content || !painted) {
			throw new Error('The code editor has not rendered its lines yet');
		}

		return content;
	}, EDITOR_LOAD);

export const findCodeEditorView = async (
	root: ParentNode = document,
): Promise<EditorView> => {
	const view = EditorView.findFromDOM(await findCodeEditor(root, ''));

	if (!view) {
		throw new Error('No CodeMirror view in the code editor');
	}

	return view;
};

/** Replaces the text of the first code editor under `root`, as a typed edit would. */
export const setCodeEditorText = async (
	text: string,
	root: ParentNode = document,
): Promise<void> => {
	const view = await findCodeEditorView(root);

	view.dispatch({
		changes: { from: 0, to: view.state.doc.length, insert: text },
	});
};

/** Drops focus, so the capture has no blinking cursor or focus ring. */
export const blurActiveElement = (): void => {
	(document.activeElement as HTMLElement | null)?.blur();
};
