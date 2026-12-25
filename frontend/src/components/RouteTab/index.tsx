import { useMemo } from 'react';
import { Tabs } from '@signozhq/ui/tabs';
import cx from 'classnames';
import HeaderRightSection from 'components/HeaderRightSection/HeaderRightSection';
import { buildRoutePath } from 'lib/router/buildRoutePath';
import { matchRoute } from 'lib/router/matchRoute';
import { navigate } from 'lib/router/navigation';
import { useAppParams } from 'lib/router/useAppParams';
import { useAppPathname } from 'lib/router/useAppPathname';

import RouteTabPane from './RouteTabPane';
import { RouteTabProps } from './types';

import styles from './RouteTab.module.scss';

interface Params {
	[key: string]: string;
}

/**
 * Each pane scrolls its own content inside an OverlayScrollbar, so the tab bar
 * stays put. Mounted as the page root the pane is bounded to the viewport; inside
 * a plain block wrapper the scroller is inert and the page scrolls as usual.
 * Pane content that needs a bounded box must size itself with `height: 100%`
 * (the scroller's viewport is block flow, so `flex: 1` has no effect there).
 */
function RouteTab({
	routes,
	activeKey,
	onChangeHandler,
	showRightSection = true,
	className,
	defaultActiveKey,
	tabBarExtraContent,
	tabBarStyle,
	flushTabBar,
}: RouteTabProps): JSX.Element {
	const params = useAppParams<Params>();
	const pathname = useAppPathname();

	// Find the matching route for the current pathname
	const currentRoute = routes.find((route) => {
		const routePath = route.route.split('?')[0];
		return matchRoute(pathname, routePath, { exact: true });
	});

	const onChange = (activeRoute: string): void => {
		if (onChangeHandler) {
			onChangeHandler(activeRoute);
		}

		const selectedRoute = routes.find((e) => e.key === activeRoute);

		if (selectedRoute) {
			navigate(buildRoutePath(selectedRoute.route, params));
		}
	};

	const selectedKey = currentRoute?.key || activeKey || defaultActiveKey;
	const selected = routes.find((route) => route.key === selectedKey);

	// Memoized so that a render of this component stops at the open pane.
	const SelectedComponent = selected?.Component;
	const pane = useMemo(
		() => SelectedComponent && <RouteTabPane component={SelectedComponent} />,
		[SelectedComponent],
	);

	return (
		<div className={cx(styles.routeTab, className)} data-testid="route-tab">
			{tabBarStyle?.display !== 'none' && (
				<div className={cx(styles.bar, { [styles.isFlush]: flushTabBar })}>
					<Tabs
						variant="primary"
						orientation="horizontal"
						alignment="start"
						value={selectedKey ?? ''}
						onChange={onChange}
						items={routes.map(({ Component, name, route, key }) => ({
							key,
							label: (
								<span className={styles.tabLabel} onPointerEnter={Component.preload}>
									{name}
								</span>
							),
							testId: `route-tab-${route}`,
							render: <button type="button" />,
						}))}
						tabBarEndContent={
							tabBarExtraContent ??
							(showRightSection && (
								<HeaderRightSection
									enableAnnouncements={false}
									enableShare
									enableFeedback
								/>
							))
						}
					/>
				</div>
			)}
			{selected && (
				<div key={selected.key} className={styles.pane} role="tabpanel">
					{pane}
				</div>
			)}
		</div>
	);
}

export default RouteTab;
