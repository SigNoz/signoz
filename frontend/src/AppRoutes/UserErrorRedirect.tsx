import ROUTES from 'constants/routes';
import { Redirect } from 'lib/router/Redirect';
import { useAppPathname } from 'lib/router/useAppPathname';

/** Holds a session whose user failed to load on the error page. */
export function UserErrorRedirect(): JSX.Element | null {
	const pathname = useAppPathname();

	return pathname === ROUTES.SOMETHING_WENT_WRONG ? null : (
		<Redirect to={ROUTES.SOMETHING_WENT_WRONG} />
	);
}
