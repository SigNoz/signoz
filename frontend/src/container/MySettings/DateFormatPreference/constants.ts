import { SelectItemType } from '@signozhq/ui/select';
import { DATE_FORMAT_STYLE } from 'constants/dateTimeFormats';

export const DATE_FORMAT_OPTIONS: SelectItemType[] = [
	{ type: 'item', value: DATE_FORMAT_STYLE.DEFAULT, label: 'Default' },
	{ type: 'item', value: DATE_FORMAT_STYLE.ISO, label: 'ISO (YYYY-MM-DD)' },
	{ type: 'item', value: DATE_FORMAT_STYLE.US, label: 'US (MM/DD/YYYY)' },
	{ type: 'item', value: DATE_FORMAT_STYLE.UK, label: 'UK/EU (DD/MM/YYYY)' },
	{ type: 'item', value: DATE_FORMAT_STYLE.BROWSER, label: 'Browser locale' },
];
