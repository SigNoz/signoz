import AdvancedSection from './AdvancedSection';
import { FormTextField } from './FormTextField';

const FIELD_NAMES = ['oidcConfig.claimMapping'];

interface ClaimMappingSectionProps {
	isExpanded: boolean;
	onExpandChange: (expanded: boolean) => void;
}

function ClaimMappingSection({
	isExpanded,
	onExpandChange,
}: ClaimMappingSectionProps): JSX.Element {
	return (
		<AdvancedSection
			title="Claim Mapping (Advanced)"
			description="Configure how claims from your Identity Provider map to SigNoz user attributes. Leave empty to use default values."
			fieldNames={FIELD_NAMES}
			isExpanded={isExpanded}
			onExpandChange={onExpandChange}
		>
			<FormTextField
				name="oidcConfig.claimMapping.email"
				id="email-claim"
				label="Email Claim"
				labelTooltip="The claim key that contains the user's email address. Default: 'email'"
				placeholder="Email"
			/>
			<FormTextField
				name="oidcConfig.claimMapping.name"
				id="name-claim"
				label="Name Claim"
				labelTooltip="The claim key that contains the user's display name. Default: 'name'"
				placeholder="Name"
			/>
			<FormTextField
				name="oidcConfig.claimMapping.groups"
				id="groups-claim"
				label="Groups Claim"
				labelTooltip="The claim key that contains the user's group memberships. Used for role mapping. Default: 'groups'"
				placeholder="Groups"
			/>
			<FormTextField
				name="oidcConfig.claimMapping.role"
				id="role-claim"
				label="Role Claim"
				labelTooltip="The claim key that contains the user's role directly from the IDP. Default: 'role'"
				placeholder="Role"
			/>
		</AdvancedSection>
	);
}

export default ClaimMappingSection;
