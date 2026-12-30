import type { KeyboardEvent, SyntheticEvent } from 'react';

const keptPresses = new WeakSet<Event>();

/**
 * Marks a press as one that closes no panel. Pass it to the capture handlers of a wrapper:
 * React events follow the component tree, so presses in portals it renders count too.
 */
export function keepPanelsOpen(event: SyntheticEvent): void {
	keptPresses.add(event.nativeEvent);
}

export function doesPressKeepPanelsOpen(event: Event): boolean {
	return keptPresses.has(event);
}

/** Drawers close on an Escape that reaches `document`, wherever the focus is. */
export function keepEscapeInside(event: KeyboardEvent): void {
	if (event.key === 'Escape') {
		event.stopPropagation();
	}
}
