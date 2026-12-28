import NotFound from 'components/NotFound';
import { parseAsString, useQueryState } from 'nuqs';

import ConsentRequest from './components/ConsentRequest';

function OAuthConsent(): JSX.Element {
	const [authRequestId] = useQueryState('req', parseAsString);

	if (!authRequestId) {
		return <NotFound />;
	}

	return <ConsentRequest authRequestId={authRequestId} />;
}

export default OAuthConsent;
