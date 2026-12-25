import { memo } from 'react';
import { useAppPathname } from 'lib/router/useAppPathname';

import { hasTopNav } from './hasTopNav';
import TopNavBar from './TopNavBar';

import './TopNav.styles.scss';

function TopNav(): JSX.Element | null {
	const pathname = useAppPathname();

	return hasTopNav(pathname) ? <TopNavBar /> : null;
}

export default memo(TopNav);
