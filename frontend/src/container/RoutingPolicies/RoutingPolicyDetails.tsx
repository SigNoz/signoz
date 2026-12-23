import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Check, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dialog } from '@signozhq/ui/dialog';
import { Field } from '@signozhq/ui/field';
import { Form } from '@signozhq/ui/form';
import { InputField } from '@signozhq/ui/input';
import NotificationChannelsNotFound from 'components/NotificationChannelsNotFound/NotificationChannelsNotFound';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import AuthZSelect from 'lib/authz/components/AuthZSelect/AuthZSelect';

import { INITIAL_ROUTING_POLICY_DETAILS_FORM_STATE } from './constants';
import {
	RoutingPolicyDetailsFormState,
	RoutingPolicyDetailsProps,
} from './types';
import { useRoutingPolicyFormPermissions } from './useRoutingPolicyFormPermissions';

const FORM_ID = 'routing-policy-form';

function RoutingPolicyDetails({
	closeModal,
	mode,
	channels,
	isErrorChannels,
	isLoadingChannels,
	routingPolicy,
	handlePolicyDetailsModalAction,
	isPolicyDetailsModalActionLoading,
	refreshChannels,
}: RoutingPolicyDetailsProps): JSX.Element {
	const { isReadOnly, saveChecks, channelOptions, onPickerVisibleChange } =
		useRoutingPolicyFormPermissions(mode, routingPolicy, channels);

	const initialFormState = useMemo((): RoutingPolicyDetailsFormState => {
		if (mode === 'edit') {
			return {
				name: routingPolicy?.name || '',
				expression: routingPolicy?.expression || '',
				channels: routingPolicy?.channels || [],
				description: routingPolicy?.description || '',
			};
		}
		return INITIAL_ROUTING_POLICY_DETAILS_FORM_STATE;
	}, [routingPolicy, mode]);

	const {
		control,
		register,
		handleSubmit,
		formState: { errors },
	} = useForm<RoutingPolicyDetailsFormState>({
		mode: 'onChange',
		defaultValues: initialFormState,
	});

	const handleSave = (values: RoutingPolicyDetailsFormState): void => {
		handlePolicyDetailsModalAction(mode, {
			name: values.name,
			expression: values.expression,
			channels: values.channels,
			description: values.description,
		});
	};

	return (
		<Dialog
			title={mode === 'edit' ? 'Edit routing policy' : 'Create routing policy'}
			open
			width="wide"
			testId="routing-policy-details"
			onClose={(reason): void => {
				// A press outside must not drop a half-filled form.
				if (reason !== 'outside-press') {
					closeModal();
				}
			}}
			footerSuffix={
				<>
					<Button
						variant="outlined"
						color="secondary"
						size="md"
						prefix={<X size={16} />}
						onClick={closeModal}
						disabled={isPolicyDetailsModalActionLoading}
						disabledTooltip={undefined}
						testId="routing-policy-cancel"
					>
						Cancel
					</Button>
					<AuthZButton
						checks={saveChecks}
						size="md"
						variant="solid"
						color="primary"
						type="submit"
						form={FORM_ID}
						prefix={<Check size={16} />}
						loading={isPolicyDetailsModalActionLoading}
						testId="routing-policy-save"
					>
						Save Routing Policy
					</AuthZButton>
				</>
			}
		>
			<Form id={FORM_ID} onSubmit={handleSubmit(handleSave)}>
				<InputField
					{...register('name', {
						required: 'Please provide a name for the routing policy',
					})}
					label="Routing Policy Name"
					error={errors.name?.message}
					placeholder="e.g. Base routing policy..."
					disabled={isReadOnly}
					disabledTooltip={undefined}
					testId="routing-policy-name-input"
				/>
				<Controller
					control={control}
					name="description"
					render={({ field }): JSX.Element => (
						<InputField.TextArea
							enterKeyHint="enter"
							{...field}
							label="Description"
							rows={2}
							placeholder="e.g. This is a routing policy that..."
							disabled={isReadOnly}
							disabledTooltip={undefined}
							testId="routing-policy-description-input"
						/>
					)}
				/>
				<Controller
					control={control}
					name="expression"
					rules={{ required: 'Please provide an expression for the routing policy' }}
					render={({ field, fieldState }): JSX.Element => (
						<InputField.TextArea
							enterKeyHint="enter"
							{...field}
							label="Expression"
							error={fieldState.error?.message}
							rows={2}
							placeholder='e.g. service.name == "payment" && threshold.name == "critical"'
							disabled={isReadOnly}
							disabledTooltip={undefined}
							testId="routing-policy-expression-input"
						/>
					)}
				/>
				<Controller
					control={control}
					name="channels"
					rules={{ required: 'Please select at least one notification channel' }}
					render={({ field, fieldState }): JSX.Element => (
						<Field label="Notification Channels" error={fieldState.error?.message}>
							<AuthZSelect
								value={field.value}
								onChange={field.onChange}
								options={channelOptions}
								onDropdownVisibleChange={onPickerVisibleChange}
								placeholder="Select notification channels"
								aria-label="Notification Channels"
								maxTagCount={3}
								maxTagTextLength={10}
								status={isErrorChannels ? 'error' : undefined}
								disabled={isReadOnly || isLoadingChannels}
								notFoundContent={
									<NotificationChannelsNotFound onRefresh={refreshChannels} />
								}
								data-testid="routing-policy-channels-select"
							/>
						</Field>
					)}
				/>
			</Form>
		</Dialog>
	);
}

export default RoutingPolicyDetails;
