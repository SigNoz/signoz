import { useState } from 'react';
import { TriangleAlert } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';

import ClaimMappingSection from './components/ClaimMappingSection';
import FormCheckbox from './components/FormCheckbox';
import { FormTextField } from './components/FormTextField';
import RoleMappingSection from './components/RoleMappingSection';
import { requiredText } from './validators';

import './Providers.styles.scss';

type ExpandedSection = 'claim-mapping' | 'role-mapping' | null;

function ConfigureOIDCAuthnProvider({
	isCreate,
}: {
	isCreate: boolean;
}): JSX.Element {
	const [expandedSection, setExpandedSection] = useState<ExpandedSection>(null);

	return (
		<div className="authn-provider">
			<div className="authn-provider__columns">
				{/* Left Column - Core OIDC Settings */}
				<div className="authn-provider__left">
					<FormTextField
						name="name"
						id="oidc-domain"
						label="Domain"
						labelTooltip="The email domain for users who should use SSO (e.g., `example.com` for users with `@example.com` emails)"
						validate={requiredText('Domain is required')}
						disabled={!isCreate}
					/>
					<FormTextField
						name="oidcConfig.issuer"
						id="oidc-issuer"
						label="Issuer URL"
						labelTooltip='The URL identifier for the OIDC provider. For example: "https://accounts.google.com" or "https://login.salesforce.com".'
						validate={requiredText('Issuer URL is required')}
					/>
					<FormTextField
						name="oidcConfig.issuerAlias"
						id="oidc-issuer-alias"
						label="Issuer Alias"
						labelTooltip="Optional: Override the issuer URL from .well-known/openid-configuration for providers like Azure or Oracle IDCS."
					/>
					<FormTextField
						name="oidcConfig.clientId"
						id="oidc-client-id"
						label="Client ID"
						labelTooltip="The application's client ID from your OIDC provider."
						validate={requiredText('Client ID is required')}
					/>
					<FormTextField
						name="oidcConfig.clientSecret"
						id="oidc-client-secret"
						label="Client Secret"
						labelTooltip="The application's client secret from your OIDC provider."
						validate={requiredText('Client Secret is required')}
					/>
					<FormCheckbox
						name="oidcConfig.insecureSkipEmailVerified"
						id="oidc-skip-email-verification"
						label="Skip Email Verification"
						tooltip='Whether to skip email verification. Defaults to "false"'
					/>
					<FormCheckbox
						name="oidcConfig.getUserInfo"
						id="oidc-get-user-info"
						label="Get User Info"
						tooltip="Use the userinfo endpoint to get additional claims. Useful when providers return thin ID tokens."
					/>

					<div className="authn-provider__callout-wrapper">
						<div className="callout">
							<Callout color="warning" size="sm" icon={<TriangleAlert />}>
								OIDC won&apos;t be enabled unless you enter all the attributes above
							</Callout>
						</div>
					</div>
				</div>

				{/* Right Column - Advanced Settings */}
				<div className="authn-provider__right">
					<ClaimMappingSection
						isExpanded={expandedSection === 'claim-mapping'}
						onExpandChange={(expanded): void =>
							setExpandedSection(expanded ? 'claim-mapping' : null)
						}
					/>

					<RoleMappingSection
						isExpanded={expandedSection === 'role-mapping'}
						onExpandChange={(expanded): void =>
							setExpandedSection(expanded ? 'role-mapping' : null)
						}
					/>
				</div>
			</div>
		</div>
	);
}

export default ConfigureOIDCAuthnProvider;
