import { useTranslation } from 'react-i18next';
import { useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';

import { ChannelSpecFormValues } from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import FormField from '../FormField';
import SlackActions from './SlackActions';
import SlackFields from './SlackFields';

interface SlackProps {
	readOnly: boolean;
}

function Slack({ readOnly }: SlackProps): JSX.Element {
	const { t } = useTranslation('channels');
	const {
		register,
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

			<FormCard
				title={t('section_advanced')}
				description={t('description_slack_advanced')}
			>
				<SlackFields readOnly={readOnly} />

				<SlackActions readOnly={readOnly} />
			</FormCard>
		</>
	);
}

export default Slack;
