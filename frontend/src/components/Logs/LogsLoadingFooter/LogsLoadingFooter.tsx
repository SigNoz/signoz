import Spinner from 'components/Spinner';

export function LogsLoadingFooter(): JSX.Element {
	return <Spinner height={20} tip="Getting Logs" testId="logs-loading-footer" />;
}
