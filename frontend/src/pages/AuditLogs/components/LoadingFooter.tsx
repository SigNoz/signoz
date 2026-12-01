import Spinner from 'components/Spinner';

export function LoadingFooter(): JSX.Element {
	return (
		<Spinner height={20} tip="Getting Logs" testId="audit-logs-loading-footer" />
	);
}
