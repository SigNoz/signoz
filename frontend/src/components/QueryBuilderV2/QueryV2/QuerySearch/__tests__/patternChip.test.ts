import { EditorView } from '@codemirror/view';
import { screen } from 'tests/test-utils';

import { patternChipExtension } from '../PatternChip/patternChip';

const LONG_TEMPLATE =
	"'nova-api.log <*> INFO <*> \\'GET\\' (<*>) HTTP/1.1 status: <*> len: <*>'";
const LONG_CALL = `pattern(${LONG_TEMPLATE})`;

const createEditor = (doc: string): EditorView =>
	new EditorView({
		doc,
		extensions: [patternChipExtension],
		parent: document.body,
	});

const chips = (): HTMLElement[] =>
	screen.queryAllByTestId('query-search-pattern-chip');

describe('patternChipExtension', () => {
	let view: EditorView;

	afterEach(() => view.destroy());

	it('draws a long pattern as a chip and keeps the expression', () => {
		const doc = `service.name = 'cart' AND ${LONG_CALL}`;
		view = createEditor(doc);

		expect(chips()).toHaveLength(1);
		expect(chips()[0]).toHaveAttribute('title', LONG_TEMPLATE);
		expect(view.state.doc.toString()).toBe(doc);
	});

	it('draws a template that spans lines as one chip', () => {
		view = createEditor(LONG_CALL.replace('INFO', 'INFO\n'));

		expect(chips()).toHaveLength(1);
	});

	it.each([
		['a short pattern', "pattern('GET <*>')"],
		['an unclosed pattern', `pattern(${LONG_TEMPLATE}`],
		['a pattern inside another value', `body CONTAINS "${LONG_CALL}"`],
	])('leaves %s as text', (_, doc) => {
		view = createEditor(doc);

		expect(chips()).toHaveLength(0);
	});

	it('opens on click and closes when the editor loses focus', async () => {
		jest.useFakeTimers();
		view = createEditor(LONG_CALL);

		chips()[0].dispatchEvent(
			new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
		);
		jest.runAllTimers();
		expect(chips()).toHaveLength(0);

		view.contentDOM.blur();
		jest.runAllTimers();
		expect(chips()).toHaveLength(1);
		jest.useRealTimers();
	});
});
