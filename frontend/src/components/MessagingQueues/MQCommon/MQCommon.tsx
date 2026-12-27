import type { ReactNode } from 'react';
import { Tooltip } from 'antd';

import './MQCommon.styles.scss';

export function SelectMaxTagPlaceholder(
	omittedValues: { value?: ReactNode }[],
): JSX.Element {
	return (
		<Tooltip title={omittedValues.map(({ value }) => value).join(', ')}>
			<span>+ {omittedValues.length} </span>
		</Tooltip>
	);
}
