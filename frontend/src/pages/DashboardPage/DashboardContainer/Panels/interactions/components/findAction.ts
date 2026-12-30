import type { Action } from '../types';

/** The action with this id, among the actions or their children at any depth. */
export function findAction(actions: Action[], id: string): Action | null {
	for (const action of actions) {
		if (action.id === id) {
			return action;
		}
		const nested = action.children && findAction(action.children, id);
		if (nested) {
			return nested;
		}
	}
	return null;
}
