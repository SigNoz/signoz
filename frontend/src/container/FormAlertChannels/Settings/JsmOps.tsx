import { useTranslation } from 'react-i18next';
import { Controller, useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';
import { Select } from 'antd';
import { Typography } from '@signozhq/ui/typography';

import { ChannelSpecFormValues } from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import FormField from '../FormField';

interface JsmOpsSettingsProps {
	readOnly: boolean;
}

function JsmOpsSettings({ readOnly }: JsmOpsSettingsProps): JSX.Element {
	const { t } = useTranslation('channels');
	const {
		register,
		control,
		formState: { errors },
	} = useFormContext<ChannelSpecFormValues>();

	const advanced = (
		<>
			<FormField
				label={t('field_jsmops_tags')}
				help={t('help_jsmops_tags')}
				error={errors.tags?.message}
			>
				{/* the API takes one comma-separated string, the control edits chips */}
				<Controller
					control={control}
					name="tags"
					render={({ field }): JSX.Element => (
						<Select
							disabled={readOnly}
							mode="tags"
							open={false}
							placeholder={t('placeholder_jsmops_tags')}
							value={field.value ? String(field.value).split(',') : []}
							onChange={(value): void => field.onChange((value as string[]).join(','))}
							data-testid="jsmops-tags-select"
						/>
					)}
				/>
			</FormField>
		</>
	);

	return (
		<>
			<FormCard title={t('section_connection')}>
				<Typography
					variant="paragraph"
					size="small"
					weight="regular"
					color="secondary"
					as="p"
					marginBottom={8}
					textOverflow="wrap"
					testId="jsmops-tip"
				>
					{t('jsmops_tip')}{' '}
					<Typography.Link
						variant="paragraph"
						size="base"
						weight="regular"
						textOverflow="wrap"
						href="https://signoz.io/docs/alerts-management/notification-channel/jsm-ops/"
						target="_blank"
					>
						{t('jsmops_tip_link')}
					</Typography.Link>
				</Typography>

				<FormField
					label={t('field_jsmops_api_key')}
					help={t('help_jsmops_api_key')}
					error={errors.apiKey?.message}
					required
				>
					<Input
						{...register('apiKey')}
						aria-required
						type="password"
						testId="jsmops-api-key-textbox"
					/>
				</FormField>
			</FormCard>

			<FormCard title={t('section_advanced')}>{advanced}</FormCard>
		</>
	);
}

export default JsmOpsSettings;
