import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { TelemetryFieldKey } from 'api/v5/v5';
import { defaultAuditLogsSelectedColumns } from 'container/OptionsMenu/constants';
import { usePreferenceContext } from 'providers/preferences/context/PreferenceContextProvider';

export function useAuditLogsSelectedColumns(): TelemetryFieldKey[] {
	const { preferences } = usePreferenceContext()[SavedviewtypesSourceDTO.audit];
	return preferences?.columns ?? defaultAuditLogsSelectedColumns;
}
