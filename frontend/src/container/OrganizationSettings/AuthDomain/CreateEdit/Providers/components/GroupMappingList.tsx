import { useEffect } from 'react';
import { Controller, useFieldArray, useFormContext } from 'react-hook-form';
import { Plus, Trash2 } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import RolesSelect, { type useRoles } from 'components/RolesSelect';

import { type FormValues, SIGNOZ_VIEWER_ROLE } from '../../CreateEdit.utils';
import { required } from '../validators';
import { FormRowInput, RowError } from './FormTextField';

const LIST_NAME = 'roleMapping.groupMappingsList';

const validateGroupName = required('Group name is required');
const validateRole = required('Role is required');

function GroupMappingList({
	roles,
	isLoading,
	isError,
	error,
	refetch,
}: ReturnType<typeof useRoles>): JSX.Element {
	const { control, clearErrors } = useFormContext<FormValues>();
	const { fields, append, remove } = useFieldArray({ control, name: LIST_NAME });

	// The values outlive the list, the errors of its unmounted fields must not.
	useEffect(() => (): void => clearErrors(LIST_NAME), [clearErrors]);

	return (
		<div className="role-mapping-section__items">
			{fields.map((row, index) => (
				<div
					key={row.id}
					className="role-mapping-section__row"
					data-testid="role-mapping-row"
				>
					<div className="role-mapping-section__field--group">
						<FormRowInput
							name={`${LIST_NAME}.${index}.groupName`}
							placeholder="IDP Group Name"
							validate={validateGroupName}
							testId="role-mapping-group-name"
						/>
					</div>

					<div className="role-mapping-section__field--role">
						<Controller
							control={control}
							name={`${LIST_NAME}.${index}.role`}
							defaultValue={SIGNOZ_VIEWER_ROLE}
							rules={{ validate: validateRole }}
							render={({ field, fieldState }): JSX.Element => (
								<>
									<RolesSelect
										valueField="name"
										roles={roles}
										loading={isLoading}
										isError={isError}
										error={error}
										onRefetch={refetch}
										allowClear={false}
										value={field.value}
										onChange={field.onChange}
										testId={`role-mapping-group-role-${index}`}
									/>
									<RowError error={fieldState.error?.message} />
								</>
							)}
						/>
					</div>

					<Button
						size="md"
						variant="ghost"
						color="secondary"
						onClick={(): void => remove(index)}
						aria-label="Remove mapping"
						testId="role-mapping-remove"
						icon
					>
						<Trash2 size={12} />
					</Button>
				</div>
			))}

			<Button
				size="md"
				variant="outlined"
				color="secondary"
				onClick={(): void =>
					append({ groupName: '', role: SIGNOZ_VIEWER_ROLE }, { shouldFocus: false })
				}
				prefix={<Plus size={14} />}
				testId="role-mapping-add"
			>
				Add Group Mapping
			</Button>
		</div>
	);
}

export default GroupMappingList;
