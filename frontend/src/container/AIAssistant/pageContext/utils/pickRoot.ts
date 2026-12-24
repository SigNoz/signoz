import type { ContextTargetRefDTO } from '@signozhq/noz-client';

import { isValidKey } from './cleanFields';

interface RootOwner {
	id: string;
	root?: ContextTargetRefDTO;
}

/** The page's root: the focused owner's, else the last to register. A root the backend would reject is skipped. */
export function pickRoot(
	owners: RootOwner[],
	focusedId: string | null,
): ContextTargetRefDTO | undefined {
	const valid = owners.filter(({ root }) => root && isValidKey(root.kind));
	const owner = valid.find(({ id }) => id === focusedId) ?? valid.at(-1);
	return owner?.root;
}
