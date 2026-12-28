import cx from 'classnames';
import { FORMULA_REGEXP } from 'constants/regExp';

import styles from './QueryLetter.module.scss';

interface QueryLetterProps {
	queryName: string;
}

/** A query's name, drawn as in the query builder. */
function QueryLetter({ queryName }: QueryLetterProps): JSX.Element {
	return (
		<span
			className={cx(styles.letter, {
				[styles.formula]: FORMULA_REGEXP.test(queryName),
			})}
		>
			{queryName}
		</span>
	);
}

export default QueryLetter;
