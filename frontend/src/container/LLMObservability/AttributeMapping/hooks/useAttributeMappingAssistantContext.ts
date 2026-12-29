import { EditorModeDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import { useCanManageAttributeMapping } from './useCanManageAttributeMapping';

interface UseAttributeMappingAssistantContextArgs {
	tab: string;
	/** Edits are staged on the page until Save. */
	isDirty: boolean;
}

/** Adds the open tab and, for a user who can edit the mappings, whether they have unsaved edits. */
export function useAttributeMappingAssistantContext({
	tab,
	isDirty,
}: UseAttributeMappingAssistantContextArgs): void {
	const canManage = useCanManageAttributeMapping();

	useAssistantContext({
		tab,
		state: () =>
			canManage ? { editor: { mode: EditorModeDTO.edit, dirty: isDirty } } : null,
	});
}
