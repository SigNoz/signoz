import { useRef } from 'react';
import { fireEvent, render, screen, waitFor } from 'tests/test-utils';

import { useDismissPin } from '../useDismissPin';

function Harness({
	isPinned = true,
	onDismiss,
}: {
	isPinned?: boolean;
	onDismiss: () => void;
}): JSX.Element {
	const chartRef = useRef<HTMLDivElement>(null);
	const onPressInside = useDismissPin(isPinned, onDismiss, chartRef);
	return (
		<>
			<div data-testid="page">
				<div ref={chartRef} data-testid="chart" />
			</div>
			<div data-testid="elsewhere" />
			<div data-testid="tooltip" onPointerDownCapture={onPressInside} />
		</>
	);
}

const settle = (): Promise<void> =>
	new Promise((resolve) => {
		setTimeout(resolve);
	});

describe('useDismissPin', () => {
	it.each([
		['Escape', (): boolean => fireEvent.keyDown(document, { key: 'Escape' })],
		[
			'a press outside',
			(): boolean => fireEvent.pointerDown(screen.getByTestId('elsewhere')),
		],
		[
			'a scroll that moves the chart',
			(): boolean => fireEvent.scroll(screen.getByTestId('page')),
		],
		[
			'a wheel over the chart',
			(): boolean => fireEvent.wheel(screen.getByTestId('chart')),
		],
	])('lets go on %s', async (_name, act) => {
		const onDismiss = jest.fn();
		render(<Harness onDismiss={onDismiss} />);

		act();

		await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
	});

	it('keeps the pin on a press or scroll inside the tooltip, and a scroll elsewhere', async () => {
		const onDismiss = jest.fn();
		render(<Harness onDismiss={onDismiss} />);

		fireEvent.pointerDown(screen.getByTestId('tooltip'));
		fireEvent.scroll(screen.getByTestId('tooltip'));
		fireEvent.scroll(screen.getByTestId('elsewhere'));
		await settle();

		expect(onDismiss).not.toHaveBeenCalled();
	});

	it('does nothing while nothing is pinned', async () => {
		const onDismiss = jest.fn();
		render(<Harness isPinned={false} onDismiss={onDismiss} />);

		fireEvent.keyDown(document, { key: 'Escape' });
		fireEvent.pointerDown(screen.getByTestId('elsewhere'));
		await settle();

		expect(onDismiss).not.toHaveBeenCalled();
	});
});
