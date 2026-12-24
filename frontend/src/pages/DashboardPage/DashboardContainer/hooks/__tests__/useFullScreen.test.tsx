import { act, fireEvent, render, screen } from '@testing-library/react';

import { useFullScreen } from '../useFullScreen';

let fullScreenElement: Element | null = null;
const request = jest.fn(async (): Promise<void> => {});
const exit = jest.fn(async (): Promise<void> => {
	fullScreenElement = null;
});

function Harness(): JSX.Element {
	const { node, active, enter } = useFullScreen();
	return (
		<div ref={node} data-testid="target">
			<button type="button" data-testid="enter" onClick={(): void => void enter()}>
				{String(active)}
			</button>
		</div>
	);
}

const changeFullScreen = (event = 'fullscreenchange'): void => {
	act(() => {
		document.dispatchEvent(new Event(event));
	});
};

describe('useFullScreen', () => {
	beforeAll(() => {
		Object.defineProperty(document, 'fullscreenElement', {
			configurable: true,
			get: () => fullScreenElement,
		});
		Object.defineProperty(document, 'exitFullscreen', {
			configurable: true,
			value: exit,
		});
		HTMLElement.prototype.requestFullscreen = request;
	});

	beforeEach(() => {
		fullScreenElement = null;
		jest.clearAllMocks();
	});

	it('requests full screen for the node and follows fullscreenchange', () => {
		render(<Harness />);

		fireEvent.click(screen.getByTestId('enter'));
		expect(request).toHaveBeenCalledTimes(1);
		expect(request.mock.contexts[0]).toBe(screen.getByTestId('target'));
		expect(exit).not.toHaveBeenCalled();

		fullScreenElement = screen.getByTestId('target');
		changeFullScreen();
		expect(screen.getByTestId('enter')).toHaveTextContent('true');

		// Escape leaves full screen in the browser and only fires the event.
		fullScreenElement = null;
		changeFullScreen();
		expect(screen.getByTestId('enter')).toHaveTextContent('false');
	});

	it('exits another full screen element first', async () => {
		render(<Harness />);
		fullScreenElement = document.body;

		await act(async () => {
			fireEvent.click(screen.getByTestId('enter'));
		});

		expect(exit).toHaveBeenCalledTimes(1);
		expect(request).toHaveBeenCalledTimes(1);
	});

	it('follows the prefixed Safari event', () => {
		render(<Harness />);
		fullScreenElement = screen.getByTestId('target');

		changeFullScreen('webkitfullscreenchange');

		expect(screen.getByTestId('enter')).toHaveTextContent('true');
	});
});
