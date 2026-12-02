import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import { type PanelNodeInput, toPanelNode } from '../utils/panelAssistantNode';

/** Adds the open panel as the page's focused path while the screen showing it is mounted. */
export function usePanelAssistantPath(input: PanelNodeInput): void {
	useAssistantContext({ path: () => [toPanelNode(input)], focused: true });
}
