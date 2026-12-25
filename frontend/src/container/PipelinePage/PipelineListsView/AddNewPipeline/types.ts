import { PipelineData } from 'types/api/pipeline/def';

export type PipelineFormValues = Pick<
	PipelineData,
	'name' | 'description' | 'filter'
>;

export interface PipelineFieldProps {
	fieldData: {
		fieldName: string;
		placeholder: string;
	};
}
