import type { ContextTargetRefDTO } from '@signozhq/noz-client';

import type { DraftGroup, DraftMapper } from './types';

/** A row that is not saved yet has only a local id, which the assistant can't look up. */
export function toGroupTarget(
	group: DraftGroup | undefined,
): ContextTargetRefDTO {
	return {
		kind: 'attribute_mapping_group',
		resourceId: group?.serverId,
		resourceName: group?.name,
	};
}

export function toMapperTarget(
	mapper: DraftMapper | undefined,
): ContextTargetRefDTO {
	return {
		kind: 'attribute_mapping',
		resourceId: mapper?.serverId,
		resourceName: mapper?.name,
	};
}
