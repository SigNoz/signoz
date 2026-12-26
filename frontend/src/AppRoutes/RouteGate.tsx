import type { ComponentType } from 'react';
import { useOutletContext } from 'react-router';
import DelayedSpinner from 'components/DelayedSpinner/DelayedSpinner';
import NotFound from 'components/NotFound';
import { useIsAIAssistantPending } from 'hooks/useIsAIAssistantEnabled';

import { RoutePage } from './RoutePage';
import type { AppRoutes } from './routes';

/**
 * The routes the plan, the license and the feature flags enable. The root
 * layout computes it and hands it down as outlet context.
 */
export type EnabledRouteKeys = ReadonlySet<AppRoutes['key']>;

interface RouteGateProps {
	routeKey: AppRoutes['key'];
	component: ComponentType;
}

/**
 * The table is created once, so a route the session may not use is still in
 * it. It renders the not-found page instead, which is what the old dynamic
 * `<Switch>` fell through to.
 */
export function RouteGate({
	routeKey,
	component: Component,
}: RouteGateProps): JSX.Element {
	const enabledRouteKeys = useOutletContext<EnabledRouteKeys>();
	if (enabledRouteKeys.has(routeKey)) {
		return <RoutePage component={Component} />;
	}
	return routeKey === 'AI_ASSISTANT' ? <AIAssistantOff /> : <NotFound />;
}

function AIAssistantOff(): JSX.Element {
	return useIsAIAssistantPending() ? (
		<DelayedSpinner testId="route-loading" />
	) : (
		<NotFound />
	);
}
