import { OptionFormatTypes } from 'constants/optionsFormatTypes';

export const LOGS_FORMAT_ITEMS = [
	{
		key: OptionFormatTypes.RAW,
		label: 'Raw',
		data: {
			title: 'max lines per row',
		},
	},
	{
		key: OptionFormatTypes.LIST,
		label: 'Default',
	},
	{
		key: OptionFormatTypes.TABLE,
		label: 'Column',
		data: {
			title: 'columns',
		},
	},
];
