import { useCallback } from 'react';
import { Button } from '@signozhq/ui/button';
import { Typography } from '@signozhq/ui/typography';
import { QueryParams } from 'constants/query';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { useAppLocation } from 'lib/router/useAppLocation';
import { buildUrl } from 'lib/urlParams/url';
import { getUnstableCurrentUrl } from 'utils/getUnstableCurrentUrl';

import { SavedViewLoadErrorProps } from './types';

import styles from './SavedViewLoadError.module.scss';

function SavedViewLoadError({ onRetry }: SavedViewLoadErrorProps): JSX.Element {
	const { pathname } = useAppLocation();
	const { safeNavigate } = useSafeNavigate();

	// Not `resetView`, which also forgets the user's last used view.
	const clearView = useCallback((): void => {
		const url = getUnstableCurrentUrl();
		url.query.delete(QueryParams.viewKey);
		safeNavigate(buildUrl(pathname, url));
	}, [pathname, safeNavigate]);

	return (
		<div
			className={styles.loadError}
			role="alert"
			data-testid="saved-view-load-error"
		>
			<Typography
				variant="paragraph"
				size="base"
				weight="medium"
				color="main"
				as="span"
				textOverflow="wrap"
			>
				Couldn&apos;t load the saved view
			</Typography>
			<div className={styles.actions}>
				<Button
					size="md"
					variant="solid"
					color="primary"
					testId="saved-view-load-retry"
					onClick={onRetry}
				>
					Retry
				</Button>
				<Button
					size="md"
					variant="outlined"
					color="secondary"
					testId="saved-view-load-clear"
					onClick={clearView}
				>
					Clear view
				</Button>
			</div>
		</div>
	);
}

export default SavedViewLoadError;
