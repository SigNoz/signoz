import { useMemo } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { Info } from '@signozhq/icons';
import { Callout } from '@signozhq/ui/callout';
import { Input } from '@signozhq/ui/input';
import { Select } from '@signozhq/ui/select';
import { Switch } from '@signozhq/ui/switch';
import { Typography } from '@signozhq/ui/typography';
import { NotificationtemplatetypesTemplateTypeDTO as TemplateType } from 'api/generated/services/sigNoz.schemas';
import FormCard from 'container/FormAlertChannels/FormCard';
import FormField from 'container/FormAlertChannels/FormField';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';

import { SIGNAL_LABEL, TEMPLATE_CREATE_CHECKS } from '../../constants';
import type { NotificationTemplate } from '../../types';
import { templateUpdateChecks } from '../../utils';

import NotificationTemplateEditor from '../NotificationTemplateEditor/NotificationTemplateEditor';
import {
	DEFAULT_LOCKED_TOOLTIP,
	MANAGED_TOOLTIP,
	NO_UPDATE_TOOLTIP,
	SIGNAL_ITEMS,
	SIGNAL_LOCKED_TOOLTIP,
} from './constants';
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
	const { form, onSave, isSaving } = useTemplateForm(onDone, { template });
	const {
		register,
		control,
		formState: { errors, isDirty },
	} = form;
	const alertType = useWatch({ control, name: 'alertType' });
	const { variables, functions } = useTemplateBodyVariables(alertType);
	const saveChecks = useMemo(
		() => (template ? templateUpdateChecks(template.id) : TEMPLATE_CREATE_CHECKS),
		[template],
	);
	const { allowed, isLoading, error } = useAuthZ(saveChecks);
	// A failed check falls open and lets the API decide, like the channel form.
	const isReadOnly = !!template && !isLoading && !error && !allowed;
	const isManaged = template?.type === TemplateType.managed;
	const isLocked = isManaged || isReadOnly;
	const readOnlyReason = isReadOnly ? NO_UPDATE_TOOLTIP : undefined;
	const lockedReason = isManaged ? MANAGED_TOOLTIP : readOnlyReason;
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
				<FormField
					label="Name"
					htmlFor="template-name"
					disabledReason={lockedReason}
					required
					error={errors.name?.message}
					errorTestId="template-name-error"
				>
					<Input
						id="template-name"
						testId="template-name"
						placeholder="e.g. Payments on-call"
						aria-required
						disabled={isLocked}
						disabledTooltip={undefined}
						{...register('name')}
					/>
				</FormField>

				<FormField
					label="Description"
					htmlFor="template-description"
					disabledReason={lockedReason}
				>
					<Input
						id="template-description"
						testId="template-description"
						placeholder="e.g. Short body with runbook link"
						disabled={isLocked}
						disabledTooltip={undefined}
						{...register('description')}
					/>
				</FormField>

				<div className={styles.signalRow}>
					<FormField
						label="Signal"
						htmlFor="template-alert-type"
						disabledReason={lockedReason ?? (template && SIGNAL_LOCKED_TOOLTIP)}
						required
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
					</FormField>
					<FormField
						label={`Default for new ${SIGNAL_LABEL[alertType]} rules`}
						htmlFor="template-is-default"
						disabledReason={
							template?.isDefault ? DEFAULT_LOCKED_TOOLTIP : readOnlyReason
						}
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
										disabled={template?.isDefault || isReadOnly}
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
					</FormField>
				</div>

				<FormField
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
								readOnly={isLocked}
								placeholder="**$rule.name** is $alert.status"
								testId="template-body"
							/>
						)}
					/>
				</FormField>
			</FormCard>

			<TemplateFormFooter
				isDirty={isDirty}
				isSaving={isSaving}
				canSave={canSave}
				saveChecks={saveChecks}
				onDone={onDone}
			/>
		</form>
	);
}

export default TemplateForm;
