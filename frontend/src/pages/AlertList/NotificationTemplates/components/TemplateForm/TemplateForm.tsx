import { Controller, useWatch } from 'react-hook-form';
import { Info } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Input } from '@signozhq/ui/input';
import { Select } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import FormCard from 'container/FormAlertChannels/FormCard';

import {
	SIGNAL_LABEL,
	TEMPLATE_CREATE_CHECKS,
	templateUpdateChecks,
} from '../../constants';
import type { NotificationTemplate } from '../../types';

import NotificationTemplateEditor from '../NotificationTemplateEditor/NotificationTemplateEditor';
import {
	DEFAULT_LOCKED_TOOLTIP,
	MANAGED_TOOLTIP,
	SIGNAL_ITEMS,
	SIGNAL_LOCKED_TOOLTIP,
} from './constants';
import TemplateFormField from './TemplateFormField';
import TemplateFormFooter from './TemplateFormFooter';
import { useTemplateBodyVariables } from './useTemplateBodyVariables';
import { useTemplateForm } from './useTemplateForm';

import styles from './TemplateForm.module.scss';

interface TemplateFormProps {
	onDone: () => void;
	/** Edits this template; without it the form creates one. */
	template?: NotificationTemplate;
}

function TemplateForm({ onDone, template }: TemplateFormProps): JSX.Element {
	const { form, onSave, isSaving } = useTemplateForm(onDone, template);
	const {
		register,
		control,
		formState: { errors, isDirty },
	} = form;
	const alertType = useWatch({ control, name: 'alertType' });
	const isManaged = template?.type === 'managed';
	const { variables, functions } = useTemplateBodyVariables(alertType);
	const managedReason = isManaged ? MANAGED_TOOLTIP : undefined;
	// A managed template only takes `isDefault`, and no template can stop being
	// the default directly, so a managed default has nothing left to save.
	const canSave = !(isManaged && template.isDefault);

	return (
		<form
			className={styles.form}
			data-testid="template-form"
			onSubmit={(event): void => {
				event.preventDefault();
				void onSave();
			}}
		>
			{isManaged && (
				<Callout
					color="info"
					size="sm"
					icon={<Info />}
					testId="template-managed-callout"
				>
					{template.isDefault
						? "SigNoz manages this template. It can't be edited or deleted."
						: "SigNoz manages this template. It can't be edited or deleted, only made the default."}
				</Callout>
			)}

			<FormCard title="Template details">
				<div className={styles.fields}>
					<TemplateFormField
						label="Name"
						htmlFor="template-name"
						disabledReason={managedReason}
						required
						error={errors.name?.message}
						errorTestId="template-name-error"
					>
						<Input
							id="template-name"
							testId="template-name"
							placeholder="e.g. Payments on-call"
							aria-required
							disabled={isManaged}
							disabledTooltip={undefined}
							{...register('name')}
						/>
					</TemplateFormField>

					<TemplateFormField
						label="Description"
						htmlFor="template-description"
						disabledReason={managedReason}
						errorTestId="template-description-error"
					>
						<Input
							id="template-description"
							testId="template-description"
							placeholder="e.g. Short body with runbook link"
							disabled={isManaged}
							disabledTooltip={undefined}
							{...register('description')}
						/>
					</TemplateFormField>

					<div className={styles.signalRow}>
						<TemplateFormField
							label="Signal"
							htmlFor="template-alert-type"
							disabledReason={managedReason ?? (template && SIGNAL_LOCKED_TOOLTIP)}
							required
							errorTestId="template-alert-type-error"
						>
							<Controller
								control={control}
								name="alertType"
								render={({ field }): JSX.Element => (
									<Select
										id="template-alert-type"
										items={SIGNAL_ITEMS}
										value={field.value}
										placeholder="Select a signal"
										disabled={!!template}
										disabledTooltip={undefined}
										onChange={field.onChange}
										testId="template-alert-type"
									/>
								)}
							/>
						</TemplateFormField>
						<TemplateFormField
							label={`Default for new ${SIGNAL_LABEL[alertType]} rules`}
							htmlFor="template-is-default"
							disabledReason={template?.isDefault ? DEFAULT_LOCKED_TOOLTIP : undefined}
							errorTestId="template-is-default-error"
						>
							<div className={styles.defaultControl}>
								<Controller
									control={control}
									name="isDefault"
									render={({ field }): JSX.Element => (
										<Switch
											id="template-is-default"
											color="primary"
											textPlacement="right"
											value={field.value}
											onChange={field.onChange}
											disabled={template?.isDefault}
											disabledTooltip={undefined}
											aria-describedby="template-is-default-help"
											testId="template-is-default"
										/>
									)}
								/>
								<Typography
									id="template-is-default-help"
									variant="paragraph"
									size="base"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="wrap"
								>
									Pre-fills the body of new rules, in place of the current default.
								</Typography>
							</div>
						</TemplateFormField>
					</div>

					<TemplateFormField
						label="Body"
						required
						error={errors.body?.message}
						errorTestId="template-body-error"
					>
						<Controller
							control={control}
							name="body"
							render={({ field }): JSX.Element => (
								<NotificationTemplateEditor
									value={field.value}
									onChange={field.onChange}
									variables={variables}
									functions={functions}
									readOnly={isManaged}
									placeholder="**$rule.name** is $alert.status"
									testId="template-body"
								/>
							)}
						/>
					</TemplateFormField>
				</div>
			</FormCard>

			<TemplateFormFooter
				isDirty={isDirty}
				isSaving={isSaving}
				canSave={canSave}
				saveChecks={
					template ? templateUpdateChecks(template.id) : TEMPLATE_CREATE_CHECKS
				}
				onDone={onDone}
			/>
		</form>
	);
}

export default TemplateForm;
