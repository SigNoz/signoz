import { useTranslation } from 'react-i18next';
import { useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';

import { ChannelSpecFormValues } from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import FormField from '../FormField';

function OpsgenieForm(): JSX.Element {
	const { t } = useTranslation('channels');
	const {
		register,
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
			</FormCard>
		</>
	);
}

export default OpsgenieForm;
