import { useMemo } from 'react';
import { buildAIConnectorUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/ai-connector.permissions';
import {
	useAuthZDisabled,
	type UseAuthZDisabledReturn,
} from 'lib/authz/hooks/useAuthZDisabled/useAuthZDisabled';

export function useConnectionUpdateLock(
	connectionId: string,
): UseAuthZDisabledReturn {
	const checks = useMemo(
		() => [buildAIConnectorUpdatePermission(connectionId)],
		[connectionId],
	);

	return useAuthZDisabled(checks);
}
