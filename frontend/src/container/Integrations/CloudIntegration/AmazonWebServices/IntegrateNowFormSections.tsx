import { Dispatch, SetStateAction } from 'react';
import { Combobox } from '@signozhq/ui/combobox';
import type { ComboboxItemType } from '@signozhq/ui/combobox';
import { AwsIntegrationFormValues } from 'container/Integrations/HeroSection/types';
import { Control, Controller } from 'react-hook-form';
import { Region } from 'utils/regions';

import FieldErrorMessage from '../FieldErrorMessage/FieldErrorMessage';
import { RegionSelector } from './RegionForm/RegionSelector';

// Form section components
function RegionDeploymentSection({
	regions,
	control,
}: {
	regions: Region[];
	control: Control<AwsIntegrationFormValues>;
}): JSX.Element {
	const items: ComboboxItemType[] = regions.map((region) => ({
		type: 'group',
		value: region.id,
		label: region.name,
		items: region.subRegions.map((subRegion) => ({
			type: 'item',
			value: subRegion.id,
			label: subRegion.displayName,
		})),
	}));

	return (
		<div className="cloud-account-setup-form__form-group">
			<div className="cloud-account-setup-form__title">
				Where should we deploy the SigNoz Cloud stack?
			</div>
			<div className="cloud-account-setup-form__description">
				Choose the AWS region for CloudFormation stack deployment
			</div>
			<Controller
				name="region"
				control={control}
				rules={{ required: 'Please select a region' }}
				render={({ field, fieldState }): JSX.Element => (
					<>
						<Combobox
							testId="aws-deployment-region-select"
							aria-label="Deployment region"
							placeholder="e.g. US East (N. Virginia)"
							searchInputProps={{ placeholder: 'Search regions…' }}
							items={items}
							value={field.value}
							onChange={(value): void => field.onChange(value ?? '')}
							onBlur={field.onBlur}
						/>
						<FieldErrorMessage error={fieldState.error} />
					</>
				)}
			/>
		</div>
	);
}

function MonitoringRegionsSection({
	selectedRegions,
	setSelectedRegions,
	setIncludeAllRegions,
}: {
	selectedRegions: string[];
	setSelectedRegions: Dispatch<SetStateAction<string[]>>;
	setIncludeAllRegions: Dispatch<SetStateAction<boolean>>;
}): JSX.Element {
	return (
		<div className="cloud-account-setup-form__form-group">
			<div className="cloud-account-setup-form__title">
				Which regions do you want to monitor?
			</div>
			<div className="cloud-account-setup-form__description">
				Choose only the regions you want SigNoz to monitor. You can enable all at
				once, or pick specific ones:
			</div>

			<RegionSelector
				selectedRegions={selectedRegions}
				setSelectedRegions={setSelectedRegions}
				setIncludeAllRegions={setIncludeAllRegions}
			/>
		</div>
	);
}

function ComplianceNote(): JSX.Element {
	return (
		<div className="cloud-account-setup-form__form-group">
			<div className="cloud-account-setup-form__note">
				Note: Some organizations may require the CloudFormation stack to be deployed
				in the same region as their primary infrastructure for compliance or latency
				reasons.
			</div>
		</div>
	);
}

export { ComplianceNote, MonitoringRegionsSection, RegionDeploymentSection };
