import { ReactNode, Suspense } from 'react';
import { useChunkLoads } from 'utils/useChunkLoads';

interface LazyBoundaryProps {
	fallback: ReactNode;
	children: ReactNode;
}

/**
 * `Suspense` for components loaded through `lazyRetry`. React 19 keeps a new
 * fallback up for at least 300 ms when only the loaded chunk asks for a render.
 * An ordinary update has no such wait, so each chunk load triggers one here.
 */
function LazyBoundary({ fallback, children }: LazyBoundaryProps): JSX.Element {
	useChunkLoads((state) => state.count);

	return <Suspense fallback={fallback}>{children}</Suspense>;
}

export default LazyBoundary;
