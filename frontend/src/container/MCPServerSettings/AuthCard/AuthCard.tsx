import { Skeleton } from 'antd';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Divider } from '@signozhq/ui/divider';
import { Info, KeyRound } from '@signozhq/icons';
import CopyIconButton from '../CopyIconButton';

import './AuthCard.styles.scss';

interface AuthCardProps {
	isAdmin: boolean;
	instanceUrl: string;
	isLoadingInstanceUrl?: boolean;
	onCopyInstanceUrl: () => void;
	onCreateServiceAccount: () => void;
}

function AuthCard({
	isAdmin,
	instanceUrl,
	isLoadingInstanceUrl = false,
	onCopyInstanceUrl,
	onCreateServiceAccount,
}: AuthCardProps): JSX.Element {
	return (
		<section className="mcp-auth-card">
			<h3 className="mcp-auth-card__title">
				<Badge color="secondary" variant="solid">
					2
				</Badge>
				Sign in with SigNoz (OAuth)
			</h3>
			<p className="mcp-auth-card__description">
				On the authorization page, paste the workspace URL below and select{' '}
				<strong>Continue with SigNoz</strong>.
			</p>

			<div className="mcp-auth-card__field">
				<span className="mcp-auth-card__field-label">Workspace URL</span>
				{isLoadingInstanceUrl ? (
					<div data-testid="mcp-instance-url-skeleton">
						<Skeleton.Input active size="small" />
					</div>
				) : (
					<div className="mcp-auth-card__endpoint-value">
						<span data-testid="mcp-instance-url">{instanceUrl}</span>
						<CopyIconButton
							testId="mcp-copy-workspace-url"
							ariaLabel="Copy SigNoz workspace URL"
							onCopy={onCopyInstanceUrl}
						/>
					</div>
				)}
			</div>

			<p className="mcp-auth-card__description" data-testid="mcp-oauth">
				Sign in with your password or SSO if prompted. Review the app and redirect
				URI, then select <strong>Allow</strong> to grant the client your SigNoz
				permissions.
			</p>

			<Divider />

			<div className="mcp-auth-card__field" data-testid="mcp-service-account">
				<p className="mcp-auth-card__description">
					To use a service account’s permissions, select{' '}
					<strong>Use a service account API key instead</strong> if the key form
					isn’t already open. Enter the workspace URL and API key, then select{' '}
					<strong>Authorize access</strong>.
				</p>
				{isAdmin ? (
					<div className="mcp-auth-card__cta-row">
						<Button
							testId="mcp-create-sa"
							size="sm"
							variant="outlined"
							color="secondary"
							prefix={<KeyRound size={14} />}
							onClick={onCreateServiceAccount}
						>
							Create service account
						</Button>
						<span className="mcp-auth-card__helper-text">
							Assign a role, select <strong>Save Changes</strong>, then open{' '}
							<strong>Keys → Add Key</strong>.
						</span>
					</div>
				) : (
					<div className="mcp-auth-card__info-banner" data-testid="mcp-key-help">
						<Info size={14} />
						<span className="mcp-auth-card__helper-text">
							Need a key? Ask your workspace admin for a service account key with read
							access.
						</span>
					</div>
				)}
			</div>
		</section>
	);
}

export default AuthCard;
