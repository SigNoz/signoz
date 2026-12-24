import { KeyRound } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import {
	AuthtypesAuthClientTypeDTO,
	type AuthtypesGettableAuthRequestAuthClientDTO,
} from 'api/generated/services/sigNoz.schemas';
import AuthError from 'components/AuthError/AuthError';
import type APIError from 'types/api/error';

import styles from '../OAuthConsent.module.scss';
import type { ConsentDecision } from '../types';
import ConsentHeader from './ConsentHeader';

const DECISION_PENDING = 'Your answer is being sent';

interface ConsentPromptProps {
	authClient: AuthtypesGettableAuthRequestAuthClientDTO;
	email: string;
	error: APIError | undefined;
	pendingDecision: ConsentDecision | undefined;
	onApprove: () => void;
	onDeny: () => void;
}

function ConsentPrompt({
	authClient,
	email,
	error,
	pendingDecision,
	onApprove,
	onDeny,
}: ConsentPromptProps): JSX.Element {
	const provider =
		authClient.type === AuthtypesAuthClientTypeDTO.managed
			? 'SigNoz'
			: 'An admin of your organization';

	return (
		<div className={styles.content} data-testid="oauth-consent-prompt">
			<ConsentHeader
				icon={<KeyRound size={32} />}
				title={`${authClient.displayName} wants to access your SigNoz account`}
				description="It will be able to see and do everything you can in SigNoz. Allow it only if you started this request."
			/>

			<dl className={styles.card}>
				<div className={styles.detail}>
					<dt>
						<Typography
							variant="label"
							size="base"
							weight="regular"
							color="secondary"
							as="span"
							textOverflow="wrap"
						>
							Signed in as
						</Typography>
					</dt>
					<dd className={styles.detailValue} data-testid="oauth-consent-email">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="main"
							as="span"
							textOverflow="wrap"
						>
							{email}
						</Typography>
					</dd>
				</div>
				<div className={styles.detail}>
					<dt>
						<Typography
							variant="label"
							size="base"
							weight="regular"
							color="secondary"
							as="span"
							textOverflow="wrap"
						>
							App added by
						</Typography>
					</dt>
					<dd className={styles.detailValue} data-testid="oauth-consent-provider">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="main"
							as="span"
							textOverflow="wrap"
						>
							{provider}
						</Typography>
					</dd>
				</div>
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
