import { useTranslation } from 'react-i18next';
import { Controller, useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';
import { Input as AntdInput } from 'antd';

import {
	ChannelKind,
	ChannelSpecFormValues,
} from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import FormField from '../FormField';
import { useTemplateFieldVisibility } from '../useTemplateFieldVisibility';
import SlackActions from './SlackActions';
import SlackFields from './SlackFields';

const { TextArea } = AntdInput;

const MESSAGE_FIELDS = ['title', 'titleLink', 'text'] as const;

interface SlackProps {
	readOnly: boolean;
	hideTemplateFields: boolean;
}

function Slack({ readOnly, hideTemplateFields }: SlackProps): JSX.Element {
	const { t } = useTranslation('channels');
	const isTemplateHidden = useTemplateFieldVisibility(
		ChannelKind.slack,
		hideTemplateFields,
	);
	const {
		register,
		control,
		formState: { errors },
	} = useFormContext<ChannelSpecFormValues>();
	const showMessage = MESSAGE_FIELDS.some((field) => !isTemplateHidden(field));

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

			{showMessage && (
				<FormCard title={t('section_message')}>
					{!isTemplateHidden('title') && (
						<FormField label={t('field_slack_title')} error={errors.title?.message}>
							<Controller
								control={control}
								name="title"
								render={({ field }): JSX.Element => (
									<TextArea
										data-testid="title-textarea"
										rows={4}
										value={(field.value as string) ?? ''}
										onChange={field.onChange}
										disabled={readOnly}
									/>
								)}
							/>
						</FormField>
					)}

					{!isTemplateHidden('titleLink') && (
						<FormField
							label={t('field_slack_title_link')}
							error={errors.titleLink?.message}
						>
							<Input {...register('titleLink')} testId="title-link-textbox" />
						</FormField>
					)}

					{!isTemplateHidden('text') && (
						<FormField
							label={t('field_slack_description')}
							error={errors.text?.message}
						>
							<Controller
								control={control}
								name="text"
								render={({ field }): JSX.Element => (
									<TextArea
										placeholder={t('placeholder_slack_description')}
										data-testid="description-textarea"
										value={(field.value as string) ?? ''}
										onChange={field.onChange}
										disabled={readOnly}
									/>
								)}
							/>
						</FormField>
					)}
				</FormCard>
			)}

			<FormCard
				title={t('section_advanced')}
				description={t('description_slack_advanced')}
			>
				{!isTemplateHidden('color') && (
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
				)}

				{!isTemplateHidden('pretext') && (
					<FormField
						label={t('field_slack_pretext')}
						help={t('help_slack_pretext')}
						error={errors.pretext?.message}
					>
						<Input {...register('pretext')} testId="slack-pretext-textbox" />
					</FormField>
				)}

				{!isTemplateHidden('fallback') && (
					<FormField
						label={t('field_slack_fallback')}
						help={t('help_slack_fallback')}
						error={errors.fallback?.message}
					>
						<Input {...register('fallback')} testId="slack-fallback-textbox" />
					</FormField>
				)}

				{!isTemplateHidden('footer') && (
					<FormField label={t('field_slack_footer')} error={errors.footer?.message}>
						<Input {...register('footer')} testId="slack-footer-textbox" />
					</FormField>
				)}

				<SlackFields readOnly={readOnly} />

				<SlackActions readOnly={readOnly} />
			</FormCard>
		</>
	);
}

export default Slack;
