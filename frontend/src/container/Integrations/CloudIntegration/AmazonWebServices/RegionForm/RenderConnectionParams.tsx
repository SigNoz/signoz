import { InputField } from '@signozhq/ui/input';
import { CloudintegrationtypesCredentialsDTO } from 'api/generated/services/sigNoz.schemas';
import { ConnectionCredentialsFormValues } from 'container/Integrations/HeroSection/types';
import { useFormContext } from 'react-hook-form';

function RenderConnectionFields({
	isConnectionParamsLoading,
	connectionParams,
}: {
	isConnectionParamsLoading?: boolean;
	connectionParams?: CloudintegrationtypesCredentialsDTO | null;
}): JSX.Element | null {
	const {
		register,
		formState: { errors },
	} = useFormContext<ConnectionCredentialsFormValues>();

	if (
		isConnectionParamsLoading ||
		(!!connectionParams?.ingestionUrl &&
			!!connectionParams?.ingestionKey &&
			!!connectionParams?.sigNozApiUrl &&
			!!connectionParams?.sigNozApiKey)
	) {
		return null;
	}

	return (
		<div className="cloud-account-setup-form__credentials">
			{!connectionParams?.ingestionUrl && (
				<InputField
					label="Ingestion URL"
					required
					placeholder="Enter ingestion URL"
					error={errors.ingestionUrl?.message}
					{...register('ingestionUrl', {
						required: 'Please enter ingestion URL',
					})}
				/>
			)}
			{!connectionParams?.ingestionKey && (
				<InputField
					label="Ingestion Key"
					required
					placeholder="Enter ingestion key"
					error={errors.ingestionKey?.message}
					{...register('ingestionKey', {
						required: 'Please enter ingestion key',
					})}
				/>
			)}
			{!connectionParams?.sigNozApiUrl && (
				<InputField
					label="SigNoz API URL"
					required
					placeholder="Enter SigNoz API URL"
					error={errors.sigNozApiUrl?.message}
					{...register('sigNozApiUrl', {
						required: 'Please enter SigNoz API URL',
					})}
				/>
			)}
			{!connectionParams?.sigNozApiKey && (
				<InputField
					label="SigNoz API KEY"
					required
					placeholder="Enter SigNoz API Key"
					error={errors.sigNozApiKey?.message}
					{...register('sigNozApiKey', {
						required: 'Please enter SigNoz API Key',
					})}
				/>
			)}
		</div>
	);
}

RenderConnectionFields.defaultProps = {
	connectionParams: null,
	isConnectionParamsLoading: false,
};

export default RenderConnectionFields;
