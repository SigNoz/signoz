import { Pagination } from '@signozhq/ui/pagination';
import { Spinner } from '@signozhq/ui/spinner';
import Empty from 'periscope/components/Empty/Empty';
import type { ComponentProps } from 'react';

import type { UseIngestionKeysReturn } from '../types';
import KeyCard from './KeyCard';

type KeyListProps = Omit<ComponentProps<typeof KeyCard>, 'apiKey'> & {
	ingestionKeys: UseIngestionKeysReturn;
};

function KeyList({ ingestionKeys, ...cardProps }: KeyListProps): JSX.Element {
	const { keys, isLoading, page, pageSize, total, onPageChange } = ingestionKeys;
	const lastPage = Math.max(1, Math.ceil(total / pageSize));

	return (
		<div className="ingestion-keys-list" aria-busy={isLoading}>
			{isLoading && (
				<output
					className="ingestion-keys-loading"
					aria-label="Loading ingestion keys"
				>
					<Spinner size={20} />
				</output>
			)}

			{keys.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}
			<ul>
				{keys.map((apiKey) => (
					<KeyCard key={apiKey.id} apiKey={apiKey} {...cardProps} />
				))}
			</ul>

			{lastPage > 1 && (
				<Pagination
					total={total}
					pageSize={pageSize}
					current={Math.min(page, lastPage)}
					onPageChange={onPageChange}
					showTotalLabel="Ingestion keys"
					testId="ingestion-keys-pagination"
				/>
			)}
		</div>
	);
}

export default KeyList;
