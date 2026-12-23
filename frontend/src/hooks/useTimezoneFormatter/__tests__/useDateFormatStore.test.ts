import getLocalStorageKey from 'api/browser/localstorage/get';
import removeLocalStorageKey from 'api/browser/localstorage/remove';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { DATE_FORMAT_STYLE } from 'constants/dateTimeFormats';
import { LOCALSTORAGE } from 'constants/localStorage';

const loadStore = async (): Promise<
	typeof import('../useDateFormatStore').useDateFormatStore
> => {
	let store!: typeof import('../useDateFormatStore').useDateFormatStore;
	await jest.isolateModulesAsync(async () => {
		({ useDateFormatStore: store } = await import('../useDateFormatStore'));
	});
	return store;
};

describe('useDateFormatStore', () => {
	afterEach(() => {
		removeLocalStorageKey(LOCALSTORAGE.PREFERRED_DATE_FORMAT);
	});

	it('starts on the default style when nothing is saved', async () => {
		const store = await loadStore();

		expect(store.getState().dateFormatStyle).toBe(DATE_FORMAT_STYLE.DEFAULT);
	});

	it('starts on the saved style', async () => {
		setLocalStorageKey(LOCALSTORAGE.PREFERRED_DATE_FORMAT, DATE_FORMAT_STYLE.UK);

		const store = await loadStore();

		expect(store.getState().dateFormatStyle).toBe(DATE_FORMAT_STYLE.UK);
	});

	it('starts on the default style when the saved value is unknown', async () => {
		setLocalStorageKey(LOCALSTORAGE.PREFERRED_DATE_FORMAT, 'yyyy');

		const store = await loadStore();

		expect(store.getState().dateFormatStyle).toBe(DATE_FORMAT_STYLE.DEFAULT);
	});

	it('saves the style when it changes', async () => {
		const store = await loadStore();

		store.getState().setDateFormatStyle(DATE_FORMAT_STYLE.ISO);

		expect(getLocalStorageKey(LOCALSTORAGE.PREFERRED_DATE_FORMAT)).toBe(
			DATE_FORMAT_STYLE.ISO,
		);
	});
});
