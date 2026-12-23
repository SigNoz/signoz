import { PANEL_TYPES } from 'constants/queryBuilder';
// hooks
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import useScrollToTop from 'hooks/useScrollToTop';
import { ArrowUp } from '@signozhq/icons';

import styles from './GoToTop.module.scss';

function GoToTop(): JSX.Element | null {
	const { isVisible, scrollToTop } = useScrollToTop();

	const { panelType } = useQueryBuilder();

	if (!isVisible) {
		return null;
	}

	if (panelType === PANEL_TYPES.LIST) {
		return (
			<button
				type="button"
				className={styles.goToTop}
				onClick={scrollToTop}
				aria-label="Go to top"
			>
				<ArrowUp size="md" />
			</button>
		);
	}

	return null;
}

export default GoToTop;
