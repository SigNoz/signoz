import { useCallback, useMemo } from 'react';
import { ArrowUp10, Minus } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';
import ListViewOrderBy from 'components/OrderBy/ListViewOrderBy';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { DataSource } from 'types/common/queryBuilder';
import { getListOrderBy, setListOrderBy } from 'utils/explorerUtils';

import { AUDIT_FIELD_KEYS_CONFIG } from '../constants';

import styles from './OrderBy.module.scss';

export function OrderBy(): JSX.Element {
	const { stagedQuery, currentQuery, redirectWithQueryBuilderData } =
		useQueryBuilder();

	const orderBy = useMemo(() => getListOrderBy(stagedQuery), [stagedQuery]);

	const handleOrderChange = useCallback(
		(value: string): void => {
			redirectWithQueryBuilderData(setListOrderBy(currentQuery, value));
		},
		[currentQuery, redirectWithQueryBuilderData],
	);

	return (
		<div className={styles.orderBy} data-testid="audit-logs-order-by">
			<div className={styles.label}>
				<Typography
					variant="label"
					size="small"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					Order by
				</Typography>
				<Minus size={14} />
				<ArrowUp10 size={14} />
			</div>
			<div className={styles.select}>
				<ListViewOrderBy
					value={orderBy}
					onChange={handleOrderChange}
					dataSource={DataSource.LOGS}
					fieldKeysConfig={AUDIT_FIELD_KEYS_CONFIG}
				/>
			</div>
		</div>
	);
}
