import { useState } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { TriangleAlert } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';

import type { FormValues } from '../CreateEdit.utils';
import AdvancedSection from './components/AdvancedSection';
import DomainMappingList from './components/DomainMappingList';
import EmailTagInput from './components/EmailTagInput';
import FormCheckbox from './components/FormCheckbox';
import { FormTextField } from './components/FormTextField';
import RoleMappingSection from './components/RoleMappingSection';
import { requiredText } from './validators';

import './Providers.styles.scss';

type ExpandedSection = 'workspace-groups' | 'role-mapping' | null;

const WORKSPACE_GROUPS_FIELD_NAMES = [
	'googleAuthConfig.fetchGroups',
	'googleAuthConfig.serviceAccountJson',
	'googleAuthConfig.domainToAdminEmailList',
	'googleAuthConfig.fetchTransitiveGroupMembership',
	'googleAuthConfig.allowedGroups',
];

function ConfigureGoogleAuthAuthnProvider({
	isCreate,
}: {
	isCreate: boolean;
}): JSX.Element {
	const { control } = useFormContext<FormValues>();
	const fetchGroups = useWatch({
		control,
		name: 'googleAuthConfig.fetchGroups',
	});

	const [expandedSection, setExpandedSection] = useState<ExpandedSection>(null);

	return (
		<div className="authn-provider">
			<div className="authn-provider__columns">
				{/* Left Column - Core OAuth Settings */}
				<div className="authn-provider__left">
					<FormTextField
						name="name"
						id="google-domain"
						testId="google-auth-domain"
						label="Domain"
						labelTooltip="The email domain for users who should use SSO (e.g., `example.com` for users with `@example.com` emails)"
						validate={requiredText('Domain is required')}
						disabled={!isCreate}
					/>
					<FormTextField
						name="googleAuthConfig.clientId"
						id="google-client-id"
						testId="google-auth-client-id"
						label="Client ID"
						labelTooltip="ClientID is the application's ID. For example, 292085223830.apps.googleusercontent.com."
						validate={requiredText('Client ID is required')}
					/>
					<FormTextField
						name="googleAuthConfig.clientSecret"
						id="google-client-secret"
						testId="google-auth-client-secret"
						label="Client Secret"
						labelTooltip="It is the application's secret."
						validate={requiredText('Client Secret is required')}
					/>
					<FormCheckbox
						name="googleAuthConfig.insecureSkipEmailVerified"
						id="google-skip-email-verification"
						testId="google-auth-skip-email-verified"
						label="Skip Email Verification"
						tooltip='Whether to skip email verification. Defaults to "false"'
					/>

					<div className="authn-provider__callout-wrapper">
						<div className="callout">
							<Callout color="warning" size="sm" icon={<TriangleAlert />}>
								Google OAuth2 won&apos;t be enabled unless you enter all the attributes
								above
							</Callout>
						</div>
					</div>
				</div>

				{/* Right Column - Google Workspace Groups (Advanced) */}
				<div className="authn-provider__right">
					<AdvancedSection
						title="Google Workspace Groups (Advanced)"
						description="Enable group fetching to retrieve user groups from Google Workspace. Requires a Service Account with domain-wide delegation."
						fieldNames={WORKSPACE_GROUPS_FIELD_NAMES}
						isExpanded={expandedSection === 'workspace-groups'}
						onExpandChange={(expanded): void =>
							setExpandedSection(expanded ? 'workspace-groups' : null)
						}
						headerTestId="google-auth-workspace-groups-header"
					>
						<FormCheckbox
							name="googleAuthConfig.fetchGroups"
							id="google-fetch-groups"
							testId="google-auth-fetch-groups"
							label="Fetch Groups"
							tooltip="Enable fetching Google Workspace groups for the user. Requires service account configuration."
						/>

						{fetchGroups && (
							<>
								<FormTextField
									name="googleAuthConfig.serviceAccountJson"
									id="google-service-account-json"
									testId="google-auth-service-account-json"
									label="Service Account JSON"
									labelTooltip="The JSON content of the Google Service Account credentials file. Required for group fetching."
									placeholder="Paste service account JSON"
									rows={3}
								/>

								<DomainMappingList />

								<FormCheckbox
									name="googleAuthConfig.fetchTransitiveGroupMembership"
									id="google-transitive-membership"
									testId="google-auth-transitive-membership"
									label="Fetch Transitive Group Membership"
									tooltip="If enabled, recursively fetch groups that contain other groups (transitive membership)."
								/>

								<Controller
									control={control}
									name="googleAuthConfig.allowedGroups"
									render={({ field }): JSX.Element => (
										<EmailTagInput
											id="google-allowed-groups"
											label="Allowed Groups"
											labelTooltip="Optional list of allowed groups. If configured, only users belonging to one of these groups will be allowed to login."
											value={field.value}
											onChange={field.onChange}
											placeholder="Type a group email and press Enter"
											testId="google-auth-allowed-groups"
										/>
									)}
								/>
							</>
						)}
					</AdvancedSection>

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

export default ConfigureGoogleAuthAuthnProvider;
