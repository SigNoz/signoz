import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toEditorState } from 'container/AIAssistant/pageContext/utils/editorState';
import { isEqual } from 'lodash-es';

import { toGroupTarget } from '../assistantNodes';
import type { DraftGroup, GroupDraft } from '../types';
import { groupDraftFromNode } from '../utils';

interface UseGroupAssistantPathArgs {
	isOpen: boolean;
	groups: DraftGroup[];
	/** The drawer's form; its id is null for a new group. */
	draft: GroupDraft;
}

/** Adds the mapping group its drawer edits as the focused path; no conditions. */
export function useGroupAssistantPath({
	isOpen,
	groups,
	draft,
}: UseGroupAssistantPathArgs): void {
	useAssistantContext({
		path: () => {
			if (!isOpen) {
				return null;
			}
			const group = groups.find(({ localId }) => localId === draft.id);
			const isDirty = !group || !isEqual(draft, groupDraftFromNode(group));
			return [
				{
					target: toGroupTarget(group),
					state: { editor: toEditorState({ isNew: !group?.serverId, isDirty }) },
				},
			];
		},
		focused: isOpen,
	});
}
