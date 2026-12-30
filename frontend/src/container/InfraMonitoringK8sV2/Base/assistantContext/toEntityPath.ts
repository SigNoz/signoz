import type {
	ContextNodeDTO,
	ContextStateDTO,
	ContextTargetRefDTO,
} from '@signozhq/noz-client';

import { InfraMonitoringEntity } from '../../constants';
import {
	EntityAttributes,
	getEntityIdAttributeKey,
	getEntityNameAttributeKey,
} from '../relations';
import { ENTITY_KINDS, ENTITY_PARENTS } from './constants';

function toEntityTarget(
	category: InfraMonitoringEntity,
	attributes: EntityAttributes,
): ContextTargetRefDTO | null {
	const id = attributes[getEntityIdAttributeKey(category)];
	const name = attributes[getEntityNameAttributeKey(category)];
	if (!id) {
		return null;
	}
	return {
		kind: ENTITY_KINDS[category],
		resourceId: id,
		...(name && name !== id && { resourceName: name }),
	};
}

/** The record with the parents its attributes name, outermost first; null when they carry no id for it. */
export function toEntityPath(
	category: InfraMonitoringEntity,
	attributes: EntityAttributes,
	state: ContextStateDTO,
): ContextNodeDTO[] | null {
	const target = toEntityTarget(category, attributes);
	if (!target) {
		return null;
	}
	const parents = ENTITY_PARENTS[category].flatMap((parent) => {
		const parentTarget = toEntityTarget(parent, attributes);
		return parentTarget ? [{ target: parentTarget }] : [];
	});
	return [...parents, { target, state }];
}
