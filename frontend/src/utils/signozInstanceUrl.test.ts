import getLocalStorageApi from 'api/browser/localstorage/get';
import { ENVIRONMENT } from 'constants/env';
import { LOCALSTORAGE } from 'constants/localStorage';

import {
	getSigNozInstanceUrl,
	getSigNozUrlHeaderValue,
} from './signozInstanceUrl';

jest.mock('api/browser/localstorage/get');
jest.mock('constants/env', () => ({
	ENVIRONMENT: { baseURL: '' },
}));

const mockedGet = getLocalStorageApi as jest.MockedFunction<
	typeof getLocalStorageApi
>;

function setOrigin(origin: string): void {
	Object.defineProperty(window, 'location', {
		value: { origin },
		writable: true,
		configurable: true,
	});
}

describe('getSigNozInstanceUrl', () => {
	beforeEach(() => {
		mockedGet.mockReset();
		ENVIRONMENT.baseURL = '';
		setOrigin('http://localhost');
	});

	it('returns the localStorage override when present', () => {
		mockedGet.mockReturnValue('https://override.example.com');
		ENVIRONMENT.baseURL = 'https://build.example.com';
		setOrigin('https://browser.example.com');

		expect(getSigNozInstanceUrl()).toBe('https://override.example.com');
		expect(mockedGet).toHaveBeenCalledWith(
			LOCALSTORAGE.ACTIVE_SIGNOZ_INSTANCE_URL,
		);
	});

	it('ignores a blank/whitespace-only override and falls through', () => {
		mockedGet.mockReturnValue('   ');
		ENVIRONMENT.baseURL = 'https://build.example.com';

		expect(getSigNozInstanceUrl()).toBe('https://build.example.com');
	});

	it('returns the build-time baseURL when no override exists (cloud)', () => {
		mockedGet.mockReturnValue(null);
		ENVIRONMENT.baseURL = 'https://build.example.com';
		setOrigin('https://browser.example.com');

		expect(getSigNozInstanceUrl()).toBe('https://build.example.com');
	});

	it('falls back to window.location.origin when baseURL is empty (self-hosted)', () => {
		mockedGet.mockReturnValue(null);
		ENVIRONMENT.baseURL = '';
		setOrigin('https://self-hosted.example.com');

		expect(getSigNozInstanceUrl()).toBe('https://self-hosted.example.com');
	});

	it('returns an empty string when nothing is resolvable', () => {
		mockedGet.mockReturnValue(null);
		ENVIRONMENT.baseURL = '';
		setOrigin('');

		expect(getSigNozInstanceUrl()).toBe('');
	});
});

describe('getSigNozUrlHeaderValue', () => {
	beforeEach(() => {
		mockedGet.mockReset();
		ENVIRONMENT.baseURL = '';
		setOrigin('http://localhost:3301');
	});

	it('omits X-SigNoz-URL for local loopback SigNoz backends even if stale cloud localStorage exists', () => {
		mockedGet.mockReturnValue('https://override.example.com');
		ENVIRONMENT.baseURL = 'http://localhost:8080';

		expect(getSigNozUrlHeaderValue()).toBeNull();

		ENVIRONMENT.baseURL = 'http://127.0.0.1:8080';
		expect(getSigNozUrlHeaderValue()).toBeNull();
	});

	it('preserves X-SigNoz-URL for remote multi-tenant SigNoz backends', () => {
		mockedGet.mockReturnValue(null);
		ENVIRONMENT.baseURL = 'https://tenant.example.com';

		expect(getSigNozUrlHeaderValue()).toBe('https://tenant.example.com');
	});
});
