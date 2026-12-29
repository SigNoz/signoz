import { act, render, screen } from 'tests/test-utils';

import TypingText from '../TypingText';

const REPLY = Array.from({ length: 100 }, (_, i) => `word${i}`).join(' ');

function reply(animate: boolean, text = REPLY): JSX.Element {
	return (
		<div data-testid="reply">
			<TypingText animate={animate}>{text}</TypingText>
		</div>
	);
}

function advance(ms: number): void {
	act(() => {
		jest.advanceTimersByTime(ms);
	});
}

describe('TypingText', () => {
	afterEach(() => {
		jest.useRealTimers();
		jest.restoreAllMocks();
	});

	it('types whole words, then finishes the text', () => {
		jest.useFakeTimers();
		render(reply(true));
		expect(screen.getByTestId('reply')).toHaveTextContent(/^$/);

		advance(50);
		const partial = screen.getByTestId('reply').textContent ?? '';
		expect(partial).toMatch(/^word0 .*word\d+$/);
		expect(REPLY.startsWith(`${partial} `)).toBe(true);

		advance(2000);
		expect(screen.getByTestId('reply')).toHaveTextContent(REPLY);
	});

	it('shows all the text at once when animate is off', () => {
		render(reply(false));

		expect(screen.getByTestId('reply')).toHaveTextContent(REPLY);
	});

	it('shows the rest at once when animate turns off, and keeps it when it turns on again', () => {
		jest.useFakeTimers();
		const { rerender } = render(reply(true));
		advance(50);

		rerender(reply(false));
		expect(screen.getByTestId('reply')).toHaveTextContent(REPLY);

		rerender(reply(true));
		expect(screen.getByTestId('reply')).toHaveTextContent(REPLY);
	});

	it('types text that arrives while it is still typing', () => {
		jest.useFakeTimers();
		const { rerender } = render(reply(true));
		advance(50);

		rerender(reply(true, `${REPLY} and more`));
		expect(screen.getByTestId('reply')).not.toHaveTextContent('and more');

		advance(2000);
		expect(screen.getByTestId('reply')).toHaveTextContent(`${REPLY} and more`);
	});

	it('shows all the text at once with reduced motion', () => {
		const reducedMotion = Object.assign(window.matchMedia(''), { matches: true });
		jest.spyOn(window, 'matchMedia').mockReturnValue(reducedMotion);

		render(reply(true));

		expect(screen.getByTestId('reply')).toHaveTextContent(REPLY);
	});
});
