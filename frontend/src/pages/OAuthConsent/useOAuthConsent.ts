import { useCallback, useEffect, useRef } from 'react';
import {
	useCreateAuthCode,
	useDeleteAuthRequest,
	useGetAuthRequest,
} from 'api/generated/services/sessions';
import type APIError from 'types/api/error';
import { toAPIError } from 'utils/errorUtils';

import { MISSING_AUTH_REQUEST_ERROR } from './constants';
import type {
	ConsentDecision,
	UseOAuthConsentArgs,
	UseOAuthConsentReturn,
} from './types';
import { getConsentStatus, redirectToAuthClient } from './utils';

export function useOAuthConsent({
	authRequestId,
}: UseOAuthConsentArgs): UseOAuthConsentReturn {
	const {
		data,
		error: loadError,
		refetch,
	} = useGetAuthRequest(
		{ id: authRequestId },
		{ query: { enabled: authRequestId !== '' } },
	);
	const authClient = data?.data.authClient;
	const consentRequired = authClient?.consentRequired;

	const {
		mutate: approve,
		reset: resetApprove,
		error: approveError,
		isLoading: isApproving,
		isSuccess: isApproved,
	} = useCreateAuthCode({
		mutation: {
			onSuccess: (response) => redirectToAuthClient(response.data.redirectURL),
		},
	});
	const {
		mutate: deny,
		reset: resetDeny,
		error: denyError,
		isLoading: isDenying,
		isSuccess: isDenied,
	} = useDeleteAuthRequest({
		mutation: {
			onSuccess: (response) => redirectToAuthClient(response.data.redirectURL),
		},
	});

	const onApprove = useCallback((): void => {
		resetDeny();
		approve({ pathParams: { id: authRequestId } });
	}, [approve, authRequestId, resetDeny]);

	const onDeny = useCallback((): void => {
		resetApprove();
		deny({ pathParams: { id: authRequestId } });
	}, [authRequestId, deny, resetApprove]);

	const onRetry = useCallback((): void => {
		void refetch();
	}, [refetch]);

	const hasAutoApproved = useRef(false);

	useEffect(() => {
		if (consentRequired !== false || hasAutoApproved.current) {
			return;
		}

		hasAutoApproved.current = true;
		onApprove();
	}, [consentRequired, onApprove]);

	const decisionError = approveError ?? denyError;
	const requestError = loadError ?? decisionError;

	let error: APIError | undefined;
	if (!authRequestId) {
		error = MISSING_AUTH_REQUEST_ERROR;
	} else if (requestError) {
		error = toAPIError(requestError);
	}

	// Stays pending after success, until the browser leaves for the auth client.
	let pendingDecision: ConsentDecision | undefined;
	if (isApproving || isApproved) {
		pendingDecision = 'approve';
	} else if (isDenying || isDenied) {
		pendingDecision = 'deny';
	}

	return {
		status: getConsentStatus({
			authRequestId,
			consentRequired,
			loadError,
			decisionError,
		}),
		authClient,
		redirectURI: data?.data.redirectURI,
		error,
		pendingDecision,
		onApprove,
		onDeny,
		onRetry,
	};
}
