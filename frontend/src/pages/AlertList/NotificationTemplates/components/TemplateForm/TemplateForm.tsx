import { Controller } from 'react-hook-form';
import { X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import MarkdownEditor from 'components/MarkdownEditor/MarkdownEditor';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';

import {
	TEMPLATE_CREATE_CHECKS,
	TEMPLATE_UPDATE_CHECKS,
} from '../../constants';
import type { NotificationTemplate } from '../../types';

import TemplateFormField from './TemplateFormField';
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

	return (
		<form
			className={styles.form}
			data-testid="template-form"
			onSubmit={(event): void => {
				event.preventDefault();
				void onSave();
			}}
		>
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
						placeholder="e.g. High latency"
						aria-required
						{...register('name')}
					/>
				</TemplateFormField>

				<TemplateFormField
					label="Title"
					htmlFor="template-title"
					error={errors.title?.message}
					errorTestId="template-title-error"
				>
					<Input
						id="template-title"
						testId="template-title"
						placeholder="[{{ .Status | toUpper }}] {{ .Labels.alertname }}"
						{...register('title')}
					/>
				</TemplateFormField>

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
							<div className={styles.editor}>
								<MarkdownEditor
									value={field.value}
									onChange={field.onChange}
									placeholder="*{{ .Labels.alertname }}* is {{ .Status }}"
									testId="template-body"
								/>
							</div>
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
					Cancel
				</Button>
				<AuthZButton
					checks={template ? TEMPLATE_UPDATE_CHECKS : TEMPLATE_CREATE_CHECKS}
					type="submit"
					variant="solid"
					color="primary"
					size="md"
					loading={isSaving}
					testId="template-save"
				>
					Save Template
				</AuthZButton>
			</div>
		</form>
	);
}

export default TemplateForm;
