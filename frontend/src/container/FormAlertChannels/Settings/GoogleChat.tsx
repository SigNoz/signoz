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

interface GoogleChatProps {
	readOnly: boolean;
	disableTemplateFields: boolean;
}

function GoogleChat({
	readOnly,
	disableTemplateFields,
}: GoogleChatProps): JSX.Element {
	const { t } = useTranslation('channels');
	const isTemplateLocked = useTemplateFieldLock(
		ChannelKind.googlechat,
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
					label={t('field_webhook_url')}
					tooltip={t('tooltip_google_chat_url')}
					error={errors.webhookUrl?.message}
					required
				>
					<Input
						{...register('webhookUrl')}
						aria-required
						testId="webhook-url-textbox"
					/>
				</FormField>

				<FormField label={t('field_slack_title')} error={errors.title?.message}>
					<Controller
						control={control}
						name="title"
						render={({ field }): JSX.Element => (
							<TemplateFieldLock
								isLocked={isTemplateLocked('title')}
								testId="template-lock-title"
							>
								<TextArea
									disabled={readOnly || isTemplateLocked('title')}
									rows={4}
									data-testid="title-textarea"
									value={(field.value as string) ?? ''}
									onChange={field.onChange}
								/>
							</TemplateFieldLock>
						)}
					/>
				</FormField>

				<FormField
					label={t('field_slack_description')}
					error={errors.text?.message}
				>
					<Controller
						control={control}
						name="text"
						render={({ field }): JSX.Element => (
							<TemplateFieldLock
								isLocked={isTemplateLocked('text')}
								testId="template-lock-text"
							>
								<TextArea
									disabled={readOnly || isTemplateLocked('text')}
									rows={4}
									data-testid="description-textarea"
									placeholder={t('placeholder_slack_description')}
									value={(field.value as string) ?? ''}
									onChange={field.onChange}
								/>
							</TemplateFieldLock>
						)}
					/>
				</FormField>
			</FormCard>
		</>
	);
}

export default GoogleChat;
