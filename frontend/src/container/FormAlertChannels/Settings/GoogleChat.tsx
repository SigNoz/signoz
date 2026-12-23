import { useTranslation } from 'react-i18next';
import { Controller, useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';

import { ChannelSpecFormValues } from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import FormField from '../FormField';

interface GoogleChatProps {
	readOnly: boolean;
}

function GoogleChat({ readOnly }: GoogleChatProps): JSX.Element {
	const { t } = useTranslation('channels');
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
							<Input.TextArea
								disabledTooltip={undefined}
								enterKeyHint="enter"
								disabled={readOnly}
								rows={4}
								testId="title-textarea"
								value={(field.value as string) ?? ''}
								onChange={field.onChange}
							/>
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
							<Input.TextArea
								disabledTooltip={undefined}
								enterKeyHint="enter"
								disabled={readOnly}
								rows={4}
								testId="description-textarea"
								placeholder={t('placeholder_slack_description')}
								value={(field.value as string) ?? ''}
								onChange={field.onChange}
							/>
						)}
					/>
				</FormField>
			</FormCard>
		</>
	);
}

export default GoogleChat;
