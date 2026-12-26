import { forwardRef } from 'react';
import cx from 'classnames';

import styles from './Layout.module.scss';
import type { ContentProps } from './types';

/** The main area of a `Layout`, which takes the space left over. */
const Content = forwardRef<HTMLElement, ContentProps>(function Content(
	{ className, ...rest },
	ref,
) {
	return <main ref={ref} className={cx(styles.content, className)} {...rest} />;
});

export default Content;
