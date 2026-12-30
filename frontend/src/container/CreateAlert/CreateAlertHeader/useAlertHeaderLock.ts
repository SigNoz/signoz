import { useMemo } from 'react';
import { buildRuleUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';
import {
	useAuthZDisabled,
	UseAuthZDisabledReturn,
} from 'lib/authz/hooks/useAuthZDisabled/useAuthZDisabled';

/**
 * Renaming or relabelling a saved rule is an update; a new rule is gated on
 * its Save. A `lockedReason` locks edits on top of that, unless the update
 * check already does.
 */
export function useAlertHeaderLock(
	isEditMode: boolean,
	ruleId: string | undefined,
	lockedReason: string | undefined,
): UseAuthZDisabledReturn {
	const updateChecks = useMemo(
		() => (isEditMode && ruleId ? [buildRuleUpdatePermission(ruleId)] : []),
		[isEditMode, ruleId],
	);
	const updateLock = useAuthZDisabled(updateChecks);

	if (lockedReason && !updateLock.disabled) {
		return { disabled: true, disabledTooltip: lockedReason };
	}

	return updateLock;
}
