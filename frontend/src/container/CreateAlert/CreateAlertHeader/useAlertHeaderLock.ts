import { useMemo } from 'react';
import ROUTES from 'constants/routes';
import { useIsNotificationTemplateEnabled } from 'hooks/useIsNotificationTemplateEnabled';
import { buildRuleUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';
import {
	useAuthZDisabled,
	UseAuthZDisabledReturn,
} from 'lib/authz/hooks/useAuthZDisabled/useAuthZDisabled';
import { useAppLocation } from 'lib/router/useAppLocation';

export const HISTORY_TAB_LOCK_TOOLTIP =
	'Switch to the Overview tab to edit this rule';

const HISTORY_TAB_LOCK: UseAuthZDisabledReturn = {
	disabled: true,
	disabledTooltip: HISTORY_TAB_LOCK_TOOLTIP,
};

/**
 * Renaming or relabelling a saved rule is an update; a new rule is gated on
 * its Save. The History tab has no Save bar, so edits there are locked too.
 */
export function useAlertHeaderLock(
	isEditMode: boolean,
	ruleId: string | undefined,
): UseAuthZDisabledReturn {
	const updateChecks = useMemo(
		() => (isEditMode && ruleId ? [buildRuleUpdatePermission(ruleId)] : []),
		[isEditMode, ruleId],
	);
	const updateLock = useAuthZDisabled(updateChecks);
	const { pathname } = useAppLocation();
	const isHistoryTabLockEnabled = useIsNotificationTemplateEnabled();

	const isOnHistoryTab =
		isHistoryTabLockEnabled && isEditMode && pathname === ROUTES.ALERT_HISTORY;

	return isOnHistoryTab && !updateLock.disabled ? HISTORY_TAB_LOCK : updateLock;
}
