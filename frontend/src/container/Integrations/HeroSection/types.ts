import { Dispatch, SetStateAction } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { CloudintegrationtypesCredentialsDTO } from 'api/generated/services/sigNoz.schemas';

export enum ActiveViewEnum {
	SELECT_REGIONS = 'select-regions',
	FORM = 'form',
}

export enum ModalStateEnum {
	FORM = 'form',
	WAITING = 'waiting',
	ERROR = 'error',
}

export type ConnectionCredentialsFormValues =
	CloudintegrationtypesCredentialsDTO;

export interface AwsIntegrationFormValues extends ConnectionCredentialsFormValues {
	region: string;
}

export interface AzureIntegrationFormValues extends ConnectionCredentialsFormValues {
	region: string;
	resourceGroups: string[];
}

export interface RegionFormProps {
	form: UseFormReturn<AwsIntegrationFormValues>;
	modalState: ModalStateEnum;
	selectedRegions: string[];
	includeAllRegions: boolean;
	onRegionSelect: () => void;
	onSubmit: () => Promise<void>;
	connectionCommand: string | null;
	connectionParams?: CloudintegrationtypesCredentialsDTO;
	isConnectionParamsLoading?: boolean;
	setSelectedRegions: Dispatch<SetStateAction<string[]>>;
	setIncludeAllRegions: Dispatch<SetStateAction<boolean>>;
}

export interface IntegrationModalProps {
	onClose: () => void;
}
