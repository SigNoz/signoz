import { useEffect } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { Plus, Trash2 } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';

import type { FormValues } from '../../CreateEdit.utils';
import { required, validateAdminEmail } from '../validators';
import { FormRowInput } from './FormTextField';

import './DomainMappingList.styles.scss';

const LIST_NAME = 'googleAuthConfig.domainToAdminEmailList';

const validateDomain = required('Domain is required');

function DomainMappingList(): JSX.Element {
	const { control, clearErrors } = useFormContext<FormValues>();
	const { fields, append, remove } = useFieldArray({ control, name: LIST_NAME });

	// The values outlive the list, the errors of its unmounted fields must not.
	useEffect(() => (): void => clearErrors(LIST_NAME), [clearErrors]);

	return (
		<div className="domain-mapping-list">
			<div className="domain-mapping-list__header">
				<span className="domain-mapping-list__title">
					Domain to Admin Email Mapping
				</span>
				<p className="domain-mapping-list__description">
					Map workspace domains to admin emails for service account impersonation.
					Use &quot;*&quot; as a wildcard for any domain.
				</p>
			</div>

			<div className="domain-mapping-list__items">
				{fields.map((field, index) => (
					<div key={field.id} className="domain-mapping-list__row">
						<div className="domain-mapping-list__field">
							<FormRowInput
								name={`${LIST_NAME}.${index}.domain`}
								placeholder="Domain (e.g., example.com or *)"
								validate={validateDomain}
							/>
						</div>

						<div className="domain-mapping-list__field">
							<FormRowInput
								name={`${LIST_NAME}.${index}.adminEmail`}
								placeholder="Admin Email"
								validate={validateAdminEmail}
							/>
						</div>

						<Button
							size="md"
							variant="ghost"
							color="secondary"
							onClick={(): void => remove(index)}
							aria-label="Remove mapping"
							testId="domain-mapping-remove"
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
						append({ domain: '', adminEmail: '' }, { shouldFocus: false })
					}
					prefix={<Plus size={14} />}
				>
					Add Domain Mapping
				</Button>
			</div>
		</div>
	);
}

export default DomainMappingList;
