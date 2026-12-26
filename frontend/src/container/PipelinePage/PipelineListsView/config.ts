import DescriptionTextArea from './AddNewPipeline/FormFields/DescriptionTextArea';
import FilterInput from './AddNewPipeline/FormFields/FilterInput';
import NameInput from './AddNewPipeline/FormFields/NameInput';

export const pipelineFields = [
	{
		id: 1,
		fieldName: 'Name',
		placeholder: 'pipeline_name_placeholder',
		name: 'name',
		component: NameInput,
	},
	{
		id: 2,
		fieldName: 'Description',
		placeholder: 'pipeline_description_placeholder',
		name: 'description',
		component: DescriptionTextArea,
	},
	{
		id: 3,
		fieldName: 'Filter',
		placeholder: 'pipeline_filter_placeholder',
		name: 'filter',
		component: FilterInput,
	},
];

interface PipelineColumnConfig {
	key: string;
	title: string;
	width?: number;
}

export const pipelineColumns: Array<PipelineColumnConfig> = [
	{
		key: 'orderId',
		title: '',
	},
	{
		key: 'name',
		title: 'Pipeline Name',
	},
	{
		key: 'filter',
		title: 'Filters',
	},

	{
		key: 'createdAt',
		title: 'Last Edited',
	},
	{
		key: 'createdBy',
		title: 'Edited By',
	},
];

export const processorColumns: Array<PipelineColumnConfig> = [
	{
		key: 'id',
		title: '',
		width: 150,
	},
	{
		key: 'name',
		title: '',
	},
];

export const iconStyle = { fontSize: '1rem' };
export const smallIconStyle = { fontSize: '0.75rem' };
export const holdIconStyle = { ...iconStyle, cursor: 'move' };
