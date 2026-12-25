import { keepPreviousData, useQuery } from '@tanstack/react-query';
import getUserVersion from 'api/v1/version/get';
import getUserLatestVersion from 'api/v1/version/getLatestVersion';
import { useAppContext } from 'providers/App/App';

interface AppVersion {
	currentVersion: string;
	latestVersion: string;
	isCurrentVersionError: boolean;
	isLatestVersionError: boolean;
}

export function useAppVersion(): AppVersion {
	const { isLoggedIn, isSessionPending, user } = useAppContext();

	// Several components mount these queries: a later mount must not refetch.
	const options = {
		enabled: isLoggedIn,
		refetchOnMount: false,
		retryOnMount: false,
		placeholderData: keepPreviousData,
	};

	const version = useQuery({
		queryFn: getUserVersion,
		queryKey: ['getUserVersion', user?.accessJwt],
		...options,
		enabled: isLoggedIn && !isSessionPending,
	});

	const latest = useQuery({
		queryFn: getUserLatestVersion,
		queryKey: ['getUserLatestVersion', user?.accessJwt],
		...options,
	});

	return {
		currentVersion: version.data?.data?.version ?? '',
		latestVersion: latest.data?.payload?.tag_name ?? '',
		isCurrentVersionError: version.isError,
		isLatestVersionError: latest.isError,
	};
}
