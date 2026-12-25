import AdvancedSection from './AdvancedSection';
import { FormTextField } from './FormTextField';

const FIELD_NAMES = ['samlConfig.attributeMapping'];

interface AttributeMappingSectionProps {
	isExpanded: boolean;
	onExpandChange: (expanded: boolean) => void;
}

function AttributeMappingSection({
	isExpanded,
	onExpandChange,
}: AttributeMappingSectionProps): JSX.Element {
	return (
		<AdvancedSection
			title="Attribute Mapping (Advanced)"
			description="Configure how SAML assertion attributes from your Identity Provider map to SigNoz user attributes. Leave empty to use default values."
			fieldNames={FIELD_NAMES}
			isExpanded={isExpanded}
			onExpandChange={onExpandChange}
		>
			<FormTextField
				name="samlConfig.attributeMapping.email"
				id="email-attribute"
				label="Email Attribute"
				labelTooltip="The SAML attribute key that contains the user's email. Default: 'email'"
				placeholder="Email"
			/>
			<FormTextField
				name="samlConfig.attributeMapping.name"
				id="name-attribute"
				label="Name Attribute"
				labelTooltip="The SAML attribute key that contains the user's display name. Default: 'name'"
				placeholder="Name"
			/>
			<FormTextField
				name="samlConfig.attributeMapping.groups"
				id="groups-attribute"
				label="Groups Attribute"
				labelTooltip="The SAML attribute key that contains the user's group memberships. Used for role mapping. Default: 'groups'"
				placeholder="Groups"
			/>
			<FormTextField
				name="samlConfig.attributeMapping.role"
				id="role-attribute"
				label="Role Attribute"
				labelTooltip="The SAML attribute key that contains the user's role directly from the IDP. Default: 'role'"
				placeholder="Role"
			/>
		</AdvancedSection>
	);
}

export default AttributeMappingSection;
