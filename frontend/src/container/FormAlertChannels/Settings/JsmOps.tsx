import { useTranslation } from 'react-i18next';
import { Controller, useFormContext } from 'react-hook-form';
import { Input } from '@signozhq/ui/input';
import { Input as AntdInput, Select } from 'antd';
import { Typography } from '@signozhq/ui/typography';

import {
	ChannelKind,
	ChannelSpecFormValues,
} from '../../CreateAlertChannels/types';
import FormCard from '../FormCard';
import FormField from '../FormField';
import { useTemplateFieldVisibility } from '../useTemplateFieldVisibility';

const { TextArea } = AntdInput;

interface JsmOpsSettingsProps {
	readOnly: boolean;
	hideTemplateFields: boolean;
}

function JsmOpsSettings({
	readOnly,
	hideTemplateFields,
}: JsmOpsSettingsProps): JSX.Element {
	const { t } = useTranslation('channels');
	const isTemplateHidden = useTemplateFieldVisibility(
		ChannelKind.jsmops,
		hideTemplateFields,
	);
	const {
		register,
		control,
		formState: { errors },
	} = useFormContext<ChannelSpecFormValues>();

	const advanced = (
		<>
			{!isTemplateHidden('priority') && (
				<FormField
					label={t('field_jsmops_priority')}
					help={t('help_jsmops_priority')}
					error={errors.priority?.message}
				>
					<Controller
						control={control}
						name="priority"
						render={({ field }): JSX.Element => (
							<TextArea
								disabled={readOnly}
								rows={2}
								data-testid="jsmops-priority-textarea"
								value={(field.value as string) ?? ''}
								onChange={field.onChange}
							/>
						)}
					/>
				</FormField>
			)}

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

				{!isTemplateHidden('message') && (
					<FormField
						label={t('field_jsmops_message')}
						help={t('help_jsmops_message')}
						error={errors.message?.message}
					>
						<Controller
							control={control}
							name="message"
							render={({ field }): JSX.Element => (
								<TextArea
									disabled={readOnly}
									rows={2}
									data-testid="jsmops-message-textarea"
									value={(field.value as string) ?? ''}
									onChange={field.onChange}
								/>
							)}
						/>
					</FormField>
				)}

				{!isTemplateHidden('description') && (
					<FormField
						label={t('field_jsmops_description')}
						help={t('help_jsmops_description')}
						error={errors.description?.message}
					>
						<Controller
							control={control}
							name="description"
							render={({ field }): JSX.Element => (
								<TextArea
									disabled={readOnly}
									rows={6}
									data-testid="jsmops-description-textarea"
									value={(field.value as string) ?? ''}
									onChange={field.onChange}
								/>
							)}
						/>
					</FormField>
				)}
			</FormCard>

			<FormCard title={t('section_advanced')}>{advanced}</FormCard>
		</>
	);
}

export default JsmOpsSettings;
