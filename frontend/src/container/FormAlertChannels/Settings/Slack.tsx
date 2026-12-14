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
import SlackActions from './SlackActions';
import SlackFields from './SlackFields';

const { TextArea } = AntdInput;

interface SlackProps {
	readOnly: boolean;
	disableTemplateFields: boolean;
}

function Slack({ readOnly, disableTemplateFields }: SlackProps): JSX.Element {
	const { t } = useTranslation('channels');
	const isTemplateLocked = useTemplateFieldLock(
		ChannelKind.slack,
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
					tooltip={t('tooltip_slack_url')}
					error={errors.apiUrl?.message}
					required
				>
					<Input
						{...register('apiUrl')}
						aria-required
						testId="webhook-url-textbox"
					/>
				</FormField>

				<FormField
					help={t('slack_channel_help')}
					label={t('field_slack_recipient')}
					error={errors.channel?.message}
				>
					<Input {...register('channel')} testId="slack-channel-textbox" />
				</FormField>
			</FormCard>

			<FormCard title={t('section_message')}>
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
									data-testid="title-textarea"
									rows={4}
									value={(field.value as string) ?? ''}
									onChange={field.onChange}
									disabled={readOnly || isTemplateLocked('title')}
								/>
							</TemplateFieldLock>
						)}
					/>
				</FormField>

				<FormField
					label={t('field_slack_title_link')}
					error={errors.titleLink?.message}
				>
					<Input {...register('titleLink')} testId="title-link-textbox" />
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
									placeholder={t('placeholder_slack_description')}
									data-testid="description-textarea"
									value={(field.value as string) ?? ''}
									onChange={field.onChange}
									disabled={readOnly || isTemplateLocked('text')}
								/>
							</TemplateFieldLock>
						)}
					/>
				</FormField>
			</FormCard>

			<FormCard
				title={t('section_advanced')}
				description={t('description_slack_advanced')}
			>
				<FormField
					label={t('field_slack_color')}
					help={t('help_slack_color')}
					error={errors.color?.message}
				>
					<Input
						{...register('color')}
						placeholder={t('placeholder_slack_color')}
						testId="slack-color-textbox"
					/>
				</FormField>

				<FormField
					label={t('field_slack_pretext')}
					help={t('help_slack_pretext')}
					error={errors.pretext?.message}
				>
					<Input {...register('pretext')} testId="slack-pretext-textbox" />
				</FormField>

				<FormField
					label={t('field_slack_fallback')}
					help={t('help_slack_fallback')}
					error={errors.fallback?.message}
				>
					<Input {...register('fallback')} testId="slack-fallback-textbox" />
				</FormField>

				<FormField label={t('field_slack_footer')} error={errors.footer?.message}>
					<Input {...register('footer')} testId="slack-footer-textbox" />
				</FormField>

				<SlackFields readOnly={readOnly} />

				<SlackActions readOnly={readOnly} />
			</FormCard>
		</>
	);
}

export default Slack;
