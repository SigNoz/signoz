import React from 'react';
import { useTranslation } from 'react-i18next';
import { useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';

import { ChannelSpecFormValues } from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import FormField from '../FormField';

function MsTeams(): JSX.Element {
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
					tooltip={t('tooltip_ms_teams_url')}
					error={errors.webhookUrl?.message}
					required
				>
					<Input
						{...register('webhookUrl')}
						aria-required
						testId="webhook-url-textbox"
					/>
				</FormField>
			</FormCard>
		</>
	);
}

export default MsTeams;
