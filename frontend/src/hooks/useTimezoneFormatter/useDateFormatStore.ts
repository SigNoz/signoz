import getLocalStorageKey from 'api/browser/localstorage/get';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { DATE_FORMAT_STYLE, DateFormatStyle } from 'constants/dateTimeFormats';
import { LOCALSTORAGE } from 'constants/localStorage';
import { create } from 'zustand';

import { toDateFormatStyle } from './dateFormatStyle';

interface DateFormatState {
	dateFormatStyle: DateFormatStyle;
	setDateFormatStyle: (dateFormatStyle: DateFormatStyle) => void;
}

export const useDateFormatStore = create<DateFormatState>()((set) => ({
	dateFormatStyle:
		toDateFormatStyle(getLocalStorageKey(LOCALSTORAGE.PREFERRED_DATE_FORMAT)) ??
		DATE_FORMAT_STYLE.DEFAULT,
	setDateFormatStyle: (dateFormatStyle): void => {
		setLocalStorageKey(LOCALSTORAGE.PREFERRED_DATE_FORMAT, dateFormatStyle);
		set({ dateFormatStyle });
	},
}));
