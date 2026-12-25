import { useState } from 'react';
import { TriangleAlert } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';

import AttributeMappingSection from './components/AttributeMappingSection';
import FormCheckbox from './components/FormCheckbox';
import { FormTextField } from './components/FormTextField';
import RoleMappingSection from './components/RoleMappingSection';
import { requiredText } from './validators';

import './Providers.styles.scss';

type ExpandedSection = 'attribute-mapping' | 'role-mapping' | null;

function ConfigureSAMLAuthnProvider({
	isCreate,
}: {
	isCreate: boolean;
}): JSX.Element {
	const [expandedSection, setExpandedSection] = useState<ExpandedSection>(null);

	return (
		<div className="authn-provider">
			<div className="authn-provider__columns">
				{/* Left Column - Core SAML Settings */}
				<div className="authn-provider__left">
					<FormTextField
						name="name"
						id="saml-domain"
						label="Domain"
						labelTooltip="The email domain for users who should use SSO (e.g., `example.com` for users with `@example.com` emails)"
						validate={requiredText('Domain is required')}
						disabled={!isCreate}
					/>
					<FormTextField
						name="samlConfig.location"
						id="saml-acs-url"
						label="SAML ACS URL"
						labelTooltip="The SSO endpoint of the SAML identity provider. It can typically be found in the SingleSignOnService element in the SAML metadata of the identity provider."
						validate={requiredText('SAML ACS URL is required')}
					/>
					<FormTextField
						name="samlConfig.entityId"
						id="saml-entity-id"
						label="SAML Entity ID"
						labelTooltip="The entityID of the SAML identity provider. It can typically be found in the EntityID attribute of the EntityDescriptor element in the SAML metadata."
						validate={requiredText('SAML Entity ID is required')}
					/>
					<FormTextField
						name="samlConfig.certificate"
						id="saml-certificate"
						label="SAML X.509 Certificate"
						labelTooltip="The certificate of the SAML identity provider. It can typically be found in the X509Certificate element in the SAML metadata."
						validate={requiredText('SAML Certificate is required')}
						placeholder="Paste X.509 certificate"
						rows={3}
					/>
					<FormCheckbox
						name="samlConfig.insecureSkipAuthNRequestsSigned"
						id="saml-skip-signing"
						label="Skip Signing AuthN Requests"
						tooltip="Whether to skip signing the SAML requests. For providers like JumpCloud, this should be enabled."
					/>

					<div className="authn-provider__callout-wrapper">
						<div className="callout">
							<Callout color="warning" size="sm" icon={<TriangleAlert />}>
								SAML won&apos;t be enabled unless you enter all the attributes above
							</Callout>
						</div>
					</div>
				</div>

				{/* Right Column - Advanced Settings */}
				<div className="authn-provider__right">
					<AttributeMappingSection
						isExpanded={expandedSection === 'attribute-mapping'}
						onExpandChange={(expanded): void =>
							setExpandedSection(expanded ? 'attribute-mapping' : null)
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

export default ConfigureSAMLAuthnProvider;
