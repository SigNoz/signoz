import { useCallback } from 'react';

interface PersistentPaneProps {
	element: HTMLElement;
}

/**
 * Hosts an element that a portal renders into. The portal's owner stays mounted,
 * so the pane keeps its state while its tab panel is unmounted.
 */
function PersistentPane({ element }: PersistentPaneProps): JSX.Element {
	const attachElement = useCallback(
		(host: HTMLDivElement | null): void => {
			host?.appendChild(element);
		},
		[element],
	);

	return <div ref={attachElement} />;
}

export default PersistentPane;
