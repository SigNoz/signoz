import { KeyRound, Unlink } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Skeleton } from '@signozhq/ui/skeleton';
import AuthError from 'components/AuthError/AuthError';
import AuthPageContainer from 'components/AuthPageContainer';
import { parseAsString, useQueryState } from 'nuqs';
import { useAppContext } from 'providers/App/App';

import ConsentHeader from './components/ConsentHeader';
import ConsentPrompt from './components/ConsentPrompt';
import styles from './OAuthConsent.module.scss';
import { useOAuthConsent } from './useOAuthConsent';

function OAuthConsent(): JSX.Element {
	const [authRequestId] = useQueryState('req', parseAsString.withDefault(''));
	const { user } = useAppContext();
	const {
		status,
		authClient,
		error,
		pendingDecision,
		onApprove,
		onDeny,
		onRetry,
	} = useOAuthConsent({ authRequestId });

	return (
		<AuthPageContainer>
			<div className={styles.page}>
				{status === 'loading' && (
					<div className={styles.content}>
						<Skeleton testId="oauth-consent-loading" />
					</div>
				)}

				{status === 'invalid' && (
					<div className={styles.content} data-testid="oauth-consent-invalid">
						<ConsentHeader
							icon={<Unlink size={32} />}
							title="This request is no longer valid"
							description="It may have expired or already been answered. Go back to the app you came from and connect to SigNoz again."
						/>
					</div>
				)}

				{status === 'failed' && error && (
					<div className={styles.content} data-testid="oauth-consent-failed">
						<ConsentHeader
							icon={<Unlink size={32} />}
							title="We couldn't load this request"
							description="Try again. If it keeps failing, go back to the app you came from and connect to SigNoz again."
						/>
						<AuthError error={error} />
						<div className={styles.actions}>
							<Button
								variant="solid"
								color="primary"
								size="md"
								width="100%"
								testId="oauth-consent-retry"
								onClick={onRetry}
							>
								Try again
							</Button>
						</div>
					</div>
				)}

				{status === 'redirecting' && authClient && (
					<div className={styles.content} data-testid="oauth-consent-redirecting">
						<ConsentHeader
							icon={<KeyRound size={32} />}
							title={`Connecting ${authClient.displayName} to SigNoz`}
							description="Taking you back to the app…"
						/>
					</div>
				)}

				{status === 'prompt' && authClient && (
					<ConsentPrompt
						authClient={authClient}
						email={user.email}
						error={error}
						pendingDecision={pendingDecision}
						onApprove={onApprove}
						onDeny={onDeny}
					/>
				)}
			</div>
		</AuthPageContainer>
	);
}

export default OAuthConsent;
