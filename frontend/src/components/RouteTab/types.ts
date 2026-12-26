import { ComponentType, CSSProperties } from 'react';
import type { LoadableComponent } from 'components/Loadable/types';

export type TabRoutes = {
	name: React.ReactNode;
	route: string;
	Component: ComponentType & Partial<Pick<LoadableComponent, 'preload'>>;
	key: string;
};

export interface RouteTabProps {
	routes: TabRoutes[];
	activeKey: string | undefined;
	defaultActiveKey?: string;
	className?: string;
	tabBarExtraContent?: React.ReactNode;
	/** Only `display: 'none'` is honoured: it removes the tab bar. */
	tabBarStyle?: CSSProperties;
	/** Drops the gap under the tab bar, for panes that start with a toolbar. */
	flushTabBar?: boolean;
	onChangeHandler?: (key: string) => void;
	showRightSection?: boolean;
}
