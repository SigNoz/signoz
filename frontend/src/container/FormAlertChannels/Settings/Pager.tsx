import { useTranslation } from 'react-i18next';
import { useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';

import { ChannelSpecFormValues } from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import FormField from '../FormField';

function PagerForm(): JSX.Element {
	const { t } = useTranslation('channels');
	const {
		register,
		formState: { errors },
	} = useFormContext<ChannelSpecFormValues>();
	return (
		<>
			<FormCard title={t('section_connection')}>
				<FormField
					label={t('field_pager_routing_key')}
					tooltip={t('tooltip_pager_routing_key')}
					error={errors.routingKey?.message}
					required
				>
					<Input
						{...register('routingKey')}
						aria-required
						testId="pager-routing-key-textbox"
					/>
				</FormField>

				<FormField
					help={t('help_pager_component')}
					label={t('field_pager_component')}
					error={errors.component?.message}
				>
					<Input {...register('component')} />
				</FormField>

				<FormField
					help={t('help_pager_group')}
					label={t('field_pager_group')}
					error={errors.group?.message}
				>
					<Input {...register('group')} testId="pager-group-textarea" />
				</FormField>

				<FormField
					help={t('help_pager_class')}
					label={t('field_pager_class')}
					error={errors.class?.message}
				>
					<Input {...register('class')} testId="pager-class-textarea" />
				</FormField>
				<FormField
					help={t('help_pager_client')}
					label={t('field_pager_client')}
					error={errors.client?.message}
				>
					<Input {...register('client')} testId="pager-client-textarea" />
				</FormField>
			</FormCard>
		</>
	);
}

export default PagerForm;
