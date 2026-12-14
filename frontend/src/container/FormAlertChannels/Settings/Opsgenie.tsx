import { useTranslation } from 'react-i18next';
import { Controller, useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';
import { Input as AntdInput } from 'antd';

import { ChannelSpecFormValues } from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import { ChannelKind } from 'container/CreateAlertChannels/types';
import FormField from '../FormField';
import TemplateFieldLock from '../TemplateFieldLock';
import { useTemplateFieldLock } from '../useTemplateFieldLock';

const { TextArea } = AntdInput;

interface OpsgenieFormProps {
	readOnly: boolean;
	disableTemplateFields: boolean;
}

function OpsgenieForm({
	readOnly,
	disableTemplateFields,
}: OpsgenieFormProps): JSX.Element {
	const { t } = useTranslation('channels');
	const isTemplateLocked = useTemplateFieldLock(
		ChannelKind.opsgenie,
		disableTemplateFields,
	);
	const {
		register,
		control,
		formState: { errors },
	} = useFormContext<ChannelSpecFormValues>();

	return (
		<>
			<FormCard title={t('section_connection')}>
				<FormField
					label={t('field_opsgenie_api_key')}
					tooltip={t('tooltip_opsgenie_api_key')}
					error={errors.apiKey?.message}
					required
				>
					<Input
						{...register('apiKey')}
						aria-required
						testId="opsgenie-api-key-textbox"
					/>
				</FormField>

				<FormField
					help={t('help_opsgenie_message')}
					label={t('field_opsgenie_message')}
					error={errors.message?.message}
				>
					<Controller
						control={control}
						name="message"
						render={({ field }): JSX.Element => (
							<TemplateFieldLock
								isLocked={isTemplateLocked('message')}
								testId="template-lock-message"
							>
								<TextArea
									rows={4}
									placeholder={t('placeholder_opsgenie_message')}
									data-testid="opsgenie-message-textarea"
									value={(field.value as string) ?? ''}
									onChange={field.onChange}
									disabled={readOnly || isTemplateLocked('message')}
								/>
							</TemplateFieldLock>
						)}
					/>
				</FormField>

				<FormField
					help={t('help_opsgenie_description')}
					label={t('field_opsgenie_description')}
					error={errors.description?.message}
				>
					<Controller
						control={control}
						name="description"
						render={({ field }): JSX.Element => (
							<TemplateFieldLock
								isLocked={isTemplateLocked('description')}
								testId="template-lock-description"
							>
								<TextArea
									rows={4}
									placeholder={t('placeholder_opsgenie_description')}
									data-testid="opsgenie-description-textarea"
									value={(field.value as string) ?? ''}
									onChange={field.onChange}
									disabled={readOnly || isTemplateLocked('description')}
								/>
							</TemplateFieldLock>
						)}
					/>
				</FormField>

				<FormField
					help={t('help_opsgenie_priority')}
					label={t('field_opsgenie_priority')}
					error={errors.priority?.message}
				>
					<Controller
						control={control}
						name="priority"
						render={({ field }): JSX.Element => (
							<TextArea
								rows={4}
								placeholder={t('placeholder_opsgenie_priority')}
								data-testid="opsgenie-priority-textarea"
								value={(field.value as string) ?? ''}
								onChange={field.onChange}
								disabled={readOnly}
							/>
						)}
					/>
				</FormField>
			</FormCard>
		</>
	);
}

export default OpsgenieForm;
