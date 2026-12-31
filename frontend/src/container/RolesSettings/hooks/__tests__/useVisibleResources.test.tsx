import { FeatureKeys } from 'constants/features';
import type { ReactNode } from 'react';
import { AllTheProviders, renderHook } from 'tests/test-utils';

import { createEmptyRolePermissions } from '../useRolePermissions';
import { useVisibleResources } from '../useVisibleResources';

const resources = createEmptyRolePermissions();

const visibleIds = (active: boolean): string[] =>
	renderHook(() => useVisibleResources(resources), {
		wrapper: ({ children }: { children: ReactNode }): JSX.Element => (
			<AllTheProviders
				appContextOverrides={{
					featureFlags: [
						{
							name: FeatureKeys.USE_NOTIFICATION_TEMPLATE,
							active,
							usage: 0,
							usage_limit: -1,
							route: '',
						},
					],
				}}
			>
				{children}
			</AllTheProviders>
		),
	}).result.current.map(({ resourceId }) => resourceId);

describe('useVisibleResources', () => {
	it('hides only notification templates while their flag is off', () => {
		expect(visibleIds(false)).toStrictEqual(
			resources
				.map(({ resourceId }) => resourceId)
				.filter((id) => id !== 'notification-template'),
		);
	});

	it('shows every resource once the flag is on', () => {
		expect(visibleIds(true)).toContain('notification-template');
		expect(visibleIds(true)).toHaveLength(resources.length);
	});
});
