import { Controller, useWatch } from 'react-hook-form';
import { Info, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Callout } from '@signozhq/ui/callout';
import { Input } from '@signozhq/ui/input';
import { Select } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';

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
		formState: { errors },
	} = form;
	const alertType = useWatch({ control, name: 'alertType' });
	const isManaged = template?.type === 'managed';
	const { variables, functions } = useTemplateBodyVariables(alertType);
	// A managed template only takes `isDefault`, and no template can stop being
	// the default directly, so a managed default has nothing left to save.
	const canSave = !(isManaged && template?.isDefault);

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
					{template?.isDefault
						? "SigNoz manages this template. It can't be edited or deleted."
						: "SigNoz manages this template. It can't be edited or deleted, only made the default."}
				</Callout>
			)}

			<div className={styles.fields}>
				<TemplateFormField
					label="Name"
					htmlFor="template-name"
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
						disabledTooltip={MANAGED_TOOLTIP}
						{...register('name')}
					/>
				</TemplateFormField>

				<TemplateFormField
					label="Description"
					htmlFor="template-description"
					errorTestId="template-description-error"
				>
					<Input
						id="template-description"
						testId="template-description"
						placeholder="e.g. Short body with runbook link"
						disabled={isManaged}
						disabledTooltip={MANAGED_TOOLTIP}
						{...register('description')}
					/>
				</TemplateFormField>

				<div className={styles.signalRow}>
					<TemplateFormField
						label="Signal"
						htmlFor="template-alert-type"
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
									disabledTooltip={isManaged ? MANAGED_TOOLTIP : SIGNAL_LOCKED_TOOLTIP}
									onChange={(value: string): void => field.onChange(value)}
									testId="template-alert-type"
								/>
							)}
						/>
					</TemplateFormField>
					<Controller
						control={control}
						name="isDefault"
						render={({ field }): JSX.Element => (
							<Switch
								color="primary"
								textPlacement="right"
								value={field.value}
								onChange={field.onChange}
								disabled={template?.isDefault}
								disabledTooltip={DEFAULT_LOCKED_TOOLTIP}
								description="Pre-fills the body of new rules, in place of the current default."
								testId="template-is-default"
							>
								{`Default for new ${SIGNAL_LABEL[alertType]} rules`}
							</Switch>
						)}
					/>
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

			<div className={styles.actions}>
				<Button
					variant="outlined"
					color="secondary"
					size="md"
					prefix={<X size={14} />}
					onClick={onDone}
					testId="template-cancel"
				>
					{canSave ? 'Cancel' : 'Close'}
				</Button>
				{canSave && (
					<AuthZButton
						checks={
							template ? templateUpdateChecks(template.id) : TEMPLATE_CREATE_CHECKS
						}
						type="submit"
						variant="solid"
						color="primary"
						size="md"
						loading={isSaving}
						testId="template-save"
					>
						Save Template
					</AuthZButton>
				)}
			</div>
		</form>
	);
}

export default TemplateForm;
