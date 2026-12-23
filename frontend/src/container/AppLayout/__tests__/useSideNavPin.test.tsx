import getLocalStorageApi from 'api/browser/localstorage/get';
import setLocalStorageApi from 'api/browser/localstorage/set';
import { USER_PREFERENCES } from 'constants/userPreferences';
import type { UserPreference } from 'types/api/preferences/preference';

import { screen } from 'tests/test-utils';

import { flushPendingImports, renderAppLayout } from './testUtils';

const PINNED: UserPreference = {
	name: USER_PREFERENCES.SIDENAV_PINNED,
	description: '',
	valueType: 'boolean',
	defaultValue: false,
	allowedValues: [],
	allowedScopes: ['user'],
	value: true,
};

const LOADING = { userPreferences: null, isFetchingUserPreferences: true };
const LOADED = { userPreferences: [PINNED], isFetchingUserPreferences: false };

beforeEach(() => {
	localStorage.clear();
});

it('holds the page until the first load in a browser knows the sidebar width', async () => {
	renderAppLayout(LOADING);
	await flushPendingImports();

	expect(screen.queryByTestId('page-content')).not.toBeInTheDocument();
});

it('opens at the width this browser saw last while the preferences load', async () => {
	setLocalStorageApi(USER_PREFERENCES.SIDENAV_PINNED, 'true');

	renderAppLayout(LOADING);
	await flushPendingImports();

	expect(screen.getByTestId('page-content')).toBeInTheDocument();
	expect(screen.getByTestId('sidenav')).toHaveAttribute(
		'data-collapsed',
		'false',
	);
});

it('keeps the loaded pin for the next load', async () => {
	renderAppLayout(LOADED);
	await flushPendingImports();

	expect(screen.getByTestId('page-content')).toBeInTheDocument();
	expect(getLocalStorageApi(USER_PREFERENCES.SIDENAV_PINNED)).toBe('true');
});
