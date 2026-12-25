import { ReactNode, useCallback } from 'react';
import VirtualList from 'components/VirtualList/VirtualList';

import ThreadPageLoader from './ThreadPageLoader';
import { ThreadSpan } from './types';

import styles from './ThreadSpanList.module.scss';

const ESTIMATED_SPAN_HEIGHT = 320;
const SPANS_AHEAD = 2;

const getSpanKey = (_: number, span: ThreadSpan): string => span.span_id;

interface ThreadSpanListProps {
	spans: ThreadSpan[];
	initialSpanIndex?: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
	isFetchingNextPage: boolean;
	isFetchingPreviousPage: boolean;
	fetchNextPage: () => Promise<unknown>;
	fetchPreviousPage: () => Promise<unknown>;
	renderSpan: (span: ThreadSpan) => ReactNode;
}

function ThreadSpanList({
	spans,
	initialSpanIndex,
	hasNextPage,
	hasPreviousPage,
	isFetchingNextPage,
	isFetchingPreviousPage,
	fetchNextPage,
	fetchPreviousPage,
	renderSpan,
}: ThreadSpanListProps): JSX.Element {
	const handleEndReached = useCallback((): void => {
		if (hasNextPage && !isFetchingNextPage) {
			void fetchNextPage();
		}
	}, [hasNextPage, isFetchingNextPage, fetchNextPage]);

	const handleStartReached = useCallback((): void => {
		if (hasPreviousPage && !isFetchingPreviousPage) {
			void fetchPreviousPage();
		}
	}, [hasPreviousPage, isFetchingPreviousPage, fetchPreviousPage]);

	const renderItem = useCallback(
		(_: number, span: ThreadSpan): JSX.Element => (
			<div className={styles.item}>{renderSpan(span)}</div>
		),
		[renderSpan],
	);

	return (
		<VirtualList
			className={styles.list}
			data-testid="thread-span-list"
			data={spans}
			getItemKey={getSpanKey}
			itemContent={renderItem}
			estimatedItemSize={ESTIMATED_SPAN_HEIGHT}
			overscan={SPANS_AHEAD}
			initialLocation={
				initialSpanIndex === undefined ? undefined : { index: initialSpanIndex }
			}
			keepPositionOnPrepend
			onStartReached={handleStartReached}
			onEndReached={handleEndReached}
			header={
				(hasPreviousPage || isFetchingPreviousPage) && (
					<div className={styles.item}>
						<ThreadPageLoader testId="thread-loading-previous" />
					</div>
				)
			}
			footer={
				<div className={styles.footer}>
					{isFetchingNextPage && (
						<div className={styles.item}>
							<ThreadPageLoader testId="thread-loading-next" />
						</div>
					)}
				</div>
			}
		/>
	);
}

export default ThreadSpanList;
