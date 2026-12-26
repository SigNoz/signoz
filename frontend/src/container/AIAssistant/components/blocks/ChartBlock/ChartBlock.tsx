import { lazy, memo, Suspense } from 'react';
import * as Sentry from '@sentry/react';

import ChartLoader from '../../NozChart/ChartLoader';

import UnavailableChartBlock from './UnavailableChartBlock';

const ChartBlockContent = lazy(() => import('./ChartBlockContent'));

interface ChartBlockProps {
	data: unknown;
}

/** An `ai-chart` block. The query inside is model-written, so a crash stays in the block. */
function ChartBlock({ data }: ChartBlockProps): JSX.Element {
	return (
		<Sentry.ErrorBoundary fallback={<UnavailableChartBlock />}>
			<Suspense fallback={<ChartLoader />}>
				<ChartBlockContent data={data} />
			</Suspense>
		</Sentry.ErrorBoundary>
	);
}

export default memo(ChartBlock);
