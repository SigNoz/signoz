import { FeatureKeys } from 'constants/features';
import { useAppContext } from 'providers/App/App';

export function useIsNotificationTemplateEnabled(): boolean {
	const { featureFlags } = useAppContext();
	return (
		featureFlags?.find(
			(flag) => flag.name === FeatureKeys.USE_NOTIFICATION_TEMPLATE,
		)?.active ?? false
	);
}
