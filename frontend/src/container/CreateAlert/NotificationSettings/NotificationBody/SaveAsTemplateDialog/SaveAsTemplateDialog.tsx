import type { FormEvent } from 'react';
import { Controller } from 'react-hook-form';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Input } from '@signozhq/ui/input';
import { Switch } from '@signozhq/ui/switch';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import FormField from 'container/FormAlertChannels/FormField';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { useTemplateForm } from 'pages/AlertList/NotificationTemplates/components/TemplateForm/useTemplateForm';
import {
	SIGNAL_LABEL,
	TEMPLATE_CREATE_CHECKS,
} from 'pages/AlertList/NotificationTemplates/constants';

const FORM_ID = 'save-as-template-form';

interface SaveAsTemplateDialogProps {
	body: string;
	alertType: RuletypesAlertTypeDTO;
	onClose: () => void;
}

/** Names the rule's message and saves it as a template for the rule's signal. */
function SaveAsTemplateDialog({
	body,
	alertType,
	onClose,
}: SaveAsTemplateDialogProps): JSX.Element {
	const { form, onSave, isSaving } = useTemplateForm(onClose, {
		initialValues: { body, alertType },
	});
	const {
		register,
		control,
		formState: { errors },
	} = form;
	const signal = SIGNAL_LABEL[alertType];

	const onSubmit = (event: FormEvent): void => {
		event.preventDefault();
		void onSave();
	};

	return (
		<Dialog
			open
			onClose={onClose}
			title="Save as template"
			description={`Saves this message as a ${signal} template, for other rules to start from.`}
			width="base"
			testId="save-as-template-dialog"
			footerSuffix={
				<>
					<Button
						type="button"
						variant="outlined"
						color="secondary"
						size="md"
						testId="save-as-template-cancel"
						onClick={onClose}
					>
						Cancel
					</Button>
					<AuthZButton
						checks={TEMPLATE_CREATE_CHECKS}
						type="submit"
						form={FORM_ID}
						variant="solid"
						color="primary"
						size="md"
						loading={isSaving}
						testId="save-as-template-save"
					>
						Save template
					</AuthZButton>
				</>
			}
		>
			<form id={FORM_ID} onSubmit={onSubmit}>
				<FormField
					label="Name"
					htmlFor="save-as-template-name"
					required
					error={errors.name?.message}
					errorTestId="save-as-template-name-error"
				>
					<Input
						id="save-as-template-name"
						testId="save-as-template-name"
						placeholder="e.g. Payments on-call"
						aria-required
						{...register('name')}
					/>
				</FormField>
				<FormField label="Description" htmlFor="save-as-template-description">
					<Input
						id="save-as-template-description"
						testId="save-as-template-description"
						placeholder="e.g. Short body with runbook link"
						{...register('description')}
					/>
				</FormField>
				<Controller
					control={control}
					name="isDefault"
					render={({ field }): JSX.Element => (
						<Switch
							color="primary"
							textPlacement="right"
							value={field.value}
							onChange={field.onChange}
							description="Pre-fills the body of new rules, in place of the current default."
							testId="save-as-template-is-default"
						>
							{`Default for new ${signal} rules`}
						</Switch>
					)}
				/>
			</form>
		</Dialog>
	);
}

export default SaveAsTemplateDialog;
