import { ComponentType, CSSProperties } from 'react';

export type TabRoutes = {
	name: React.ReactNode;
	route: string;
	Component: ComponentType;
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
	showRightSection: boolean;
}
