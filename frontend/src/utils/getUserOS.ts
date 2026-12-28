export enum UserOperatingSystem {
	WINDOWS = 'Windows',
	MACOS = 'Mac OS',
	LINUX = 'Linux',
}

export function getUserOperatingSystem(): UserOperatingSystem {
	// https://developer.mozilla.org/en-US/docs/Web/API/Navigator/userAgent
	if (window.navigator.userAgent.indexOf(UserOperatingSystem.WINDOWS) !== -1) {
		return UserOperatingSystem.WINDOWS;
	}

	if (window.navigator.userAgent.indexOf(UserOperatingSystem.LINUX) !== -1) {
		return UserOperatingSystem.LINUX;
	}

	// default return is MacOS
	return UserOperatingSystem.MACOS;
}
