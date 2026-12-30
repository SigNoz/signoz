import { KeyRound } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import type { AuthtypesGettableAuthRequestAuthClientDTO } from 'api/generated/services/sigNoz.schemas';
import AuthError from 'components/AuthError/AuthError';
import type APIError from 'types/api/error';

import styles from '../OAuthConsent.module.scss';
import type { ConsentDecision } from '../types';
import ConsentDetail from './ConsentDetail';
import ConsentHeader from './ConsentHeader';

const DECISION_PENDING = 'Your answer is being sent';

interface ConsentPromptProps {
	authClient: AuthtypesGettableAuthRequestAuthClientDTO;
	redirectURI: string;
	email: string;
	error: APIError | undefined;
	pendingDecision: ConsentDecision | undefined;
	onApprove: () => void;
	onDeny: () => void;
}

function ConsentPrompt({
	authClient,
	redirectURI,
	email,
	error,
	pendingDecision,
	onApprove,
	onDeny,
}: ConsentPromptProps): JSX.Element {
	return (
		<div className={styles.content} data-testid="oauth-consent-prompt">
			<ConsentHeader
				icon={<KeyRound size={32} />}
				title={`${authClient.displayName} wants to access your SigNoz account`}
				description="It will be able to see and do everything you can in SigNoz. Allow it only if you started this request."
			/>

			<dl className={styles.card}>
				<ConsentDetail
					label="Signed in as"
					value={email}
					testId="oauth-consent-email"
				/>
				<ConsentDetail
					label="Type"
					value={authClient.type}
					testId="oauth-consent-type"
				/>
				<ConsentDetail
					label="Client ID"
					value={authClient.clientId}
					testId="oauth-consent-client-id"
				/>
				<ConsentDetail
					label="Redirect URI"
					value={redirectURI}
					testId="oauth-consent-redirect-uri"
				/>
			</dl>

			{error && <AuthError error={error} />}

			<div className={styles.actions}>
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					width="100%"
					testId="oauth-consent-deny"
					loading={pendingDecision === 'deny'}
					disabled={pendingDecision === 'approve'}
					disabledTooltip={DECISION_PENDING}
					onClick={onDeny}
				>
					Deny
				</Button>
				<Button
					variant="solid"
					color="primary"
					size="md"
					width="100%"
					testId="oauth-consent-approve"
					loading={pendingDecision === 'approve'}
					disabled={pendingDecision === 'deny'}
					disabledTooltip={DECISION_PENDING}
					onClick={onApprove}
				>
					Allow
				</Button>
			</div>
		</div>
	);
}

export default ConsentPrompt;
