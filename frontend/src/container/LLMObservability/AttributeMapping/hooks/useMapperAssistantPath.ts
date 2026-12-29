import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toEditorState } from 'container/AIAssistant/pageContext/utils/editorState';
import { isEqual } from 'lodash-es';

import { toGroupTarget, toMapperTarget } from '../assistantNodes';
import type { DraftGroup, MapperDraft } from '../types';
import { mapperDraftFromNode } from '../utils';

interface UseMapperAssistantPathArgs {
	isOpen: boolean;
	groups: DraftGroup[];
	groupLocalId: string | null;
	/** The drawer's form; its id is null for a new mapping. */
	draft: MapperDraft;
}

/** Adds the mapping its drawer edits, below its group, as the focused path; no source attributes. */
export function useMapperAssistantPath({
	isOpen,
	groups,
	groupLocalId,
	draft,
}: UseMapperAssistantPathArgs): void {
	useAssistantContext({
		path: () => {
			if (!isOpen) {
				return null;
			}
			const group = groups.find(({ localId }) => localId === groupLocalId);
			const mapper = group?.mappers.find(({ localId }) => localId === draft.id);
			const isDirty = !mapper || !isEqual(draft, mapperDraftFromNode(mapper));
			return [
				{ target: toGroupTarget(group) },
				{
					target: toMapperTarget(mapper),
					state: { editor: toEditorState({ isNew: !mapper?.serverId, isDirty }) },
				},
			];
		},
		focused: isOpen,
	});
}
