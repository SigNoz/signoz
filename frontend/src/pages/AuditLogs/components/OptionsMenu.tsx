import { useMemo } from 'react';
import LogsFormatOptionsMenu from 'components/LogsFormatOptionsMenu/LogsFormatOptionsMenu';
import { OptionsMenuConfig } from 'container/OptionsMenu/types';

import { useAuditLogsOptionsStore } from '../hooks/useAuditLogsOptionsStore';

const FORMAT_ITEMS = [
	{ key: 'raw', label: 'Raw' },
	{ key: 'table', label: 'Column' },
];

export function OptionsMenu(): JSX.Element {
	const fontSize = useAuditLogsOptionsStore((state) => state.fontSize);
	const setFontSize = useAuditLogsOptionsStore((state) => state.setFontSize);
	const format = useAuditLogsOptionsStore((state) => state.format);
	const setFormat = useAuditLogsOptionsStore((state) => state.setFormat);
	const maxLines = useAuditLogsOptionsStore((state) => state.maxLines);
	const setMaxLines = useAuditLogsOptionsStore((state) => state.setMaxLines);

	const config: OptionsMenuConfig = useMemo(
		() => ({
			fontSize: { value: fontSize, onChange: setFontSize },
			format: {
				value: format,
				onChange: (value): void => {
					if (value === 'raw' || value === 'table') {
						setFormat(value);
					}
				},
			},
			maxLines: {
				value: maxLines,
				onChange: (value): void => setMaxLines(Number(value)),
			},
		}),
		[fontSize, setFontSize, format, setFormat, maxLines, setMaxLines],
	);

	return (
		<LogsFormatOptionsMenu
			items={FORMAT_ITEMS}
			selectedOptionFormat={format}
			config={config}
		/>
	);
}
