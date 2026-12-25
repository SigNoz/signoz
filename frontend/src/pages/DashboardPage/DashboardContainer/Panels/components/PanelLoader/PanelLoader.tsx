import { Spinner } from '@signozhq/ui/spinner';

import styles from './PanelLoader.module.scss';

interface PanelLoaderProps {
	'data-testid'?: string;
}

/** Centred full-panel spinner shown while a query is in flight with nothing to display yet. */
function PanelLoader({
	'data-testid': testId = 'panel-loading',
}: PanelLoaderProps): JSX.Element {
	return (
		<div className={styles.loader} data-testid={testId}>
			<Spinner size={20} role="status" aria-label="Loading" />
		</div>
	);
}

export default PanelLoader;
