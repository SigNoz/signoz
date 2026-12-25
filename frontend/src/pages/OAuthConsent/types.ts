import type { AuthtypesGettableAuthRequestAuthClientDTO } from 'api/generated/services/sigNoz.schemas';
import type APIError from 'types/api/error';

export type ConsentDecision = 'approve' | 'deny';

export type ConsentStatus =
	| 'loading'
	| 'invalid'
	| 'failed'
	| 'redirecting'
	| 'prompt';

export interface UseOAuthConsentArgs {
	authRequestId: string;
}

export interface UseOAuthConsentReturn {
	status: ConsentStatus;
	authClient: AuthtypesGettableAuthRequestAuthClientDTO | undefined;
	redirectURI: string | undefined;
	error: APIError | undefined;
	pendingDecision: ConsentDecision | undefined;
	onApprove: () => void;
	onDeny: () => void;
	onRetry: () => void;
}
