import { useAssistantState } from 'container/AIAssistant/pageContext/hooks/useAssistantState';

import { type PanelNodeInput, toPanelNode } from '../utils/panelAssistantNode';

/** Adds the open panel as the page's focused path while the screen showing it is mounted. */
export function usePanelAssistantPath(input: PanelNodeInput): void {
	useAssistantState(() => ({ path: [toPanelNode(input)] }), { focused: true });
}
