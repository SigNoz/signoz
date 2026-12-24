import { X } from '@signozhq/icons';
import {
	convertMetricKeyToTrace,
	getResourceDeploymentKeys,
} from 'hooks/useResourceAttribute/utils';

import { IQueryChipProps } from './types';
import styles from '../../ResourceAttributesFilter.module.scss';
import QueryChipItem from '../QueryChipItem';

function QueryChip({ queryData, onClose }: IQueryChipProps): JSX.Element {
	const onCloseHandler = (): void => {
		onClose(queryData.id);
	};

	const isClosable = queryData.tagKey !== getResourceDeploymentKeys();

	return (
		<span className={styles.chipContainer}>
			<QueryChipItem>{convertMetricKeyToTrace(queryData.tagKey)}</QueryChipItem>
			<QueryChipItem>{queryData.operator}</QueryChipItem>
			<QueryChipItem
				suffix={
					isClosable ? (
						<button
							className={styles.chipRemoveButton}
							type="button"
							aria-label="Remove"
							onClick={(e): void => {
								e.preventDefault();
								onCloseHandler();
							}}
						>
							<X size={12} />
						</button>
					) : undefined
				}
			>
				{queryData.tagValue.join(', ')}
			</QueryChipItem>
		</span>
	);
}

export default QueryChip;
