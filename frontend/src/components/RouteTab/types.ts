import { ComponentType } from 'react';
import { TabsProps } from 'antd';
import type { LoadableComponent } from 'components/Loadable/types';

export type TabRoutes = {
	name: React.ReactNode;
	route: string;
	Component: ComponentType & Partial<Pick<LoadableComponent, 'preload'>>;
	key: string;
};

export interface RouteTabProps {
	routes: TabRoutes[];
	activeKey: TabsProps['activeKey'];
	onChangeHandler?: (key: string) => void;
	showRightSection?: boolean;
}
