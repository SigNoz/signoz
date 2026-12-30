import { Divider } from '@signozhq/ui/divider';

import styles from './ActionList.module.scss';

/** A full-bleed rule between the heading and the actions. */
export default function ActionDivider(): JSX.Element {
	return (
		<div className={styles.divider}>
			<Divider />
		</div>
	);
}
