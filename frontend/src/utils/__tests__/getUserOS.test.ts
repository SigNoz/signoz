import { getUserOperatingSystem, UserOperatingSystem } from 'utils/getUserOS';

describe('getUserOperatingSystem', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it.each([
		[
			'Windows',
			'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
			UserOperatingSystem.WINDOWS,
		],
		[
			'macOS',
			'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
			UserOperatingSystem.MACOS,
		],
		[
			'Linux',
			'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
			UserOperatingSystem.LINUX,
		],
	])('detects %s from the user agent', (_, userAgent, expected) => {
		jest.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);

		expect(getUserOperatingSystem()).toBe(expected);
	});
});
