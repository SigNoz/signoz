import type { ComponentType } from 'react';
import { hasTopNav } from 'container/TopNav/hasTopNav';
import { useMountBeforePaint } from 'hooks/useMountBeforePaint';
import { useAppPathname } from 'lib/router/useAppPathname';

interface RoutePageProps {
	component: ComponentType;
}

/**
 * Mounts a page one step after the top nav, whose time picker sets the range the
 * page's first requests use.
 */
export function RoutePage({
	component: Component,
}: RoutePageProps): JSX.Element | null {
	const pathname = useAppPathname();
	const isReady = useMountBeforePaint(!hasTopNav(pathname));

	return isReady ? <Component /> : null;
}
