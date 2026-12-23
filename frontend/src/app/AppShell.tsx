import { ReactNode } from 'react';
import { CmdKProvider } from 'providers/cmdKProvider';
import { ErrorModalProvider } from 'providers/ErrorModalProvider';

export interface AppShellProps {
	children: ReactNode;
	/** Mounted beside the routed content: the command palette and its siblings. */
	overlays?: ReactNode;
}

/**
 * The layers between a resolved session and a page. Mounted once the boot
 * fetches settle, above `PrivateRoute`, so it also covers the redirects and the
 * not-found route, and it survives every navigation.
 *
 * A new provider belongs here if it needs the user and has to outlive the page:
 * a global overlay, a shortcut host, anything one route opens and the next one
 * keeps. The router itself is higher up, in `AppProviders`.
 */
function AppShell({ children, overlays }: AppShellProps): JSX.Element {
	return (
		<CmdKProvider>
			<ErrorModalProvider>
				{overlays}
				{children}
			</ErrorModalProvider>
		</CmdKProvider>
	);
}

AppShell.defaultProps = {
	overlays: undefined,
};

export default AppShell;
