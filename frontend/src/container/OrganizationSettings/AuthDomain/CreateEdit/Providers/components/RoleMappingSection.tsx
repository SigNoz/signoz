import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { Field } from '@signozhq/ui/field';
import RolesSelect, { useRoles } from 'components/RolesSelect';

import { type FormValues, SIGNOZ_VIEWER_ROLE } from '../../CreateEdit.utils';
import AdvancedSection from './AdvancedSection';
import FormCheckbox from './FormCheckbox';
import GroupMappingList from './GroupMappingList';

import './RoleMappingSection.styles.scss';

const FIELD_NAMES = ['roleMapping'];

interface RoleMappingSectionProps {
	isExpanded: boolean;
	onExpandChange: (expanded: boolean) => void;
}

function RoleMappingSection({
	isExpanded,
	onExpandChange,
}: RoleMappingSectionProps): JSX.Element {
	const { control } = useFormContext<FormValues>();
	const useRoleAttribute = useWatch({
		control,
		name: 'roleMapping.useRoleAttribute',
	});
	const rolesQuery = useRoles();

	return (
		<div className="role-mapping-section">
			<AdvancedSection
				title="Role Mapping (Advanced)"
				description="Configure how user roles are determined from your Identity Provider. You can either use a direct role attribute or map IDP groups to SigNoz roles."
				fieldNames={FIELD_NAMES}
				isExpanded={isExpanded}
				onExpandChange={onExpandChange}
				headerTestId="role-mapping-header"
			>
				<Controller
					control={control}
					name="roleMapping.defaultRole"
					defaultValue={SIGNOZ_VIEWER_ROLE}
					render={({ field }): JSX.Element => (
						<Field
							label="Default Role"
							labelTooltip='The default role assigned to new SSO users if no other role mapping applies. Default: "signoz-viewer"'
							htmlFor="default-role"
						>
							<RolesSelect
								id="default-role"
								valueField="name"
								roles={rolesQuery.roles}
								loading={rolesQuery.isLoading}
								isError={rolesQuery.isError}
								error={rolesQuery.error}
								onRefetch={rolesQuery.refetch}
								allowClear={false}
								value={field.value}
								onChange={field.onChange}
								testId="role-mapping-default-role"
							/>
						</Field>
					)}
				/>

				<FormCheckbox
					name="roleMapping.useRoleAttribute"
					id="use-role-attribute"
					testId="role-mapping-use-role-attribute"
					label="Use Role Attribute Directly"
					tooltip="If enabled, the role claim/attribute from the IDP will be used directly instead of group mappings. The role value must match a SigNoz role name (e.g. signoz-viewer, signoz-editor, signoz-admin, or a custom role)."
				/>

				{!useRoleAttribute && (
					<div className="role-mapping-section__group-mappings">
						<div className="role-mapping-section__group-header">
							<span className="role-mapping-section__group-title">
								Group to Role Mappings
							</span>
							<p className="role-mapping-section__group-description">
								Map IDP group names to SigNoz roles. If a user belongs to multiple
								groups, they are assigned every matching role.
							</p>
						</div>

						<GroupMappingList {...rolesQuery} />
					</div>
				)}
			</AdvancedSection>
		</div>
	);
}

export default RoleMappingSection;
