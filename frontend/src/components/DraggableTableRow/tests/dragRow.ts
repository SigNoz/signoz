import { act, fireEvent } from '@testing-library/react';

const ROW_HEIGHT = 40;

class TestPointerEvent extends MouseEvent {
	isPrimary = true;
}

export const tick = (ms = 0): Promise<void> =>
	act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

/** jsdom has no layout: stacks the sibling data rows of `row`. */
export function stackRows(row: HTMLElement): HTMLElement[] {
	const rows = Array.from(
		row.parentElement?.querySelectorAll<HTMLElement>(
			':scope > tr[data-row-key]',
		) ?? [],
	);
	rows.forEach((sibling, index) => {
		jest
			.spyOn(sibling, 'getBoundingClientRect')
			.mockReturnValue(new DOMRect(0, index * ROW_HEIGHT, 100, ROW_HEIGHT));
	});
	return rows;
}

export async function dragRow(
	source: HTMLElement,
	target: HTMLElement,
): Promise<void> {
	// jsdom has no PointerEvent, the sensor needs isPrimary
	window.PointerEvent = TestPointerEvent as unknown as typeof PointerEvent;

	const rows = stackRows(source);
	const center = (row: HTMLElement): { clientX: number; clientY: number } => ({
		clientX: 50,
		clientY: rows.indexOf(row) * ROW_HEIGHT + ROW_HEIGHT / 2,
	});

	const from = center(source);
	const to = center(target);

	fireEvent.pointerDown(source, { button: 0, ...from });
	fireEvent.pointerMove(document, { ...from, clientY: from.clientY + 10 });
	await tick();
	fireEvent.pointerMove(document, to);
	await tick();
	fireEvent.pointerUp(document, to);
	// the sensor swallows clicks for 50ms after a drag
	await tick(60);
}
