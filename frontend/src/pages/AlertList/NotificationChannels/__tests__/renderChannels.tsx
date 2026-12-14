import { VirtuosoMockContext } from 'react-virtuoso';
import { FeatureKeys } from 'constants/features';
import { defaultFeatureFlags, render } from 'tests/test-utils';

import NotificationChannels from '../NotificationChannels';

/** The list is virtualized, so jsdom needs a viewport for rows to mount. */
export function renderChannels(): ReturnType<typeof render> {
	return render(
		<VirtuosoMockContext.Provider value={{ viewportHeight: 800, itemHeight: 46 }}>
			<NotificationChannels />
		</VirtuosoMockContext.Provider>,
	);
}

export function withTemplateFlag(active: boolean): typeof defaultFeatureFlags {
	return [
		...defaultFeatureFlags.filter(
			(flag) => flag.name !== FeatureKeys.USE_NOTIFICATION_TEMPLATE,
		),
		{
			name: FeatureKeys.USE_NOTIFICATION_TEMPLATE,
			active,
			usage: 0,
			usage_limit: -1,
			route: '',
		},
	];
}
