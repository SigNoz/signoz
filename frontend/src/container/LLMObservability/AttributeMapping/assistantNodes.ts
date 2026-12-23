import {
	type ContextTargetRefDTO,
	EditorModeDTO,
	type EditorStateDTO,
} from '@signozhq/noz-client';

import type { DraftGroup, DraftMapper } from './types';

/** A row that is not saved yet has only a local id, which the assistant can't look up. */
export function toGroupTarget(
	group: DraftGroup | undefined,
): ContextTargetRefDTO {
	return {
		kind: 'attribute_mapping_group',
		resourceId: group?.serverId ?? undefined,
		resourceName: group?.name,
	};
}

export function toMapperTarget(
	mapper: DraftMapper | undefined,
): ContextTargetRefDTO {
	return {
		kind: 'attribute_mapping',
		resourceId: mapper?.serverId ?? undefined,
		resourceName: mapper?.name,
	};
}

export function toEditorState(
	row: DraftGroup | DraftMapper | undefined,
	isDirty: boolean,
): EditorStateDTO {
	return {
		mode: row?.serverId ? EditorModeDTO.edit : EditorModeDTO.create,
		dirty: isDirty || !row?.serverId,
	};
}
