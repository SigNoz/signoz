import { useMemo, useState } from 'react';
import {
	SavedviewtypesSourceDTO,
	TelemetrytypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import FieldsSelector from 'components/FieldsSelector';
import LogsFormatOptionsMenu from 'components/LogsFormatOptionsMenu/LogsFormatOptionsMenu';
import { AUDIT_LOGS_REQUIRED_COLUMNS } from 'container/OptionsMenu/constants';
import { OptionsMenuConfig } from 'container/OptionsMenu/types';
import { usePreferenceContext } from 'providers/preferences/context/PreferenceContextProvider';
import { DataSource } from 'types/common/queryBuilder';

import { useAuditLogsFormatting } from '../hooks/useAuditLogsFormatting';
import { useAuditLogsSelectedColumns } from '../hooks/useAuditLogsSelectedColumns';

const FORMAT_ITEMS = [
	{ key: 'raw', label: 'Raw' },
	{ key: 'list', label: 'Default' },
	{ key: 'table', label: 'Column' },
];

const FIELD_KEYS_CONFIG = { source: TelemetrytypesSourceDTO.audit };

export function OptionsMenu(): JSX.Element {
	const [isFieldsSelectorOpen, setIsFieldsSelectorOpen] = useState(false);
	const { updateColumns } =
		usePreferenceContext()[SavedviewtypesSourceDTO.audit];
	const selectedColumns = useAuditLogsSelectedColumns();
	const { fontSize, setFontSize, format, setFormat, maxLines, setMaxLines } =
		useAuditLogsFormatting();

	const config: OptionsMenuConfig = useMemo(
		() => ({
			fontSize: { value: fontSize, onChange: setFontSize },
			format: {
				value: format,
				onChange: setFormat,
			},
			maxLines: {
				value: maxLines,
				onChange: (value): void => setMaxLines(Number(value)),
			},
		}),
		[fontSize, setFontSize, format, setFormat, maxLines, setMaxLines],
	);

	return (
		<>
			<LogsFormatOptionsMenu
				items={FORMAT_ITEMS}
				selectedOptionFormat={format}
				config={config}
				onOpenColumns={(): void => setIsFieldsSelectorOpen(true)}
			/>
			<FieldsSelector
				isOpen={isFieldsSelectorOpen}
				title="Edit columns"
				fields={selectedColumns}
				onFieldsChange={(fields): void => updateColumns(fields)}
				onClose={(): void => setIsFieldsSelectorOpen(false)}
				signal={DataSource.LOGS}
				requiredFields={AUDIT_LOGS_REQUIRED_COLUMNS}
				fieldKeysConfig={FIELD_KEYS_CONFIG}
				allowCustomFields
			/>
		</>
	);
}
