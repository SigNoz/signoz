import { useState } from 'react';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import FieldsSelector from 'components/FieldsSelector';
import LogsFormatOptionsMenu from 'components/LogsFormatOptionsMenu/LogsFormatOptionsMenu';
import { AUDIT_LOGS_REQUIRED_COLUMNS } from 'container/OptionsMenu/constants';
import useOptionsMenu from 'container/OptionsMenu/useOptionsMenu';
import { DataSource } from 'types/common/queryBuilder';

import { AUDIT_FIELD_KEYS_CONFIG } from '../constants';

const FORMAT_ITEMS = [
	{ key: 'raw', label: 'Raw' },
	{ key: 'list', label: 'Default' },
	{ key: 'table', label: 'Column' },
];

export function OptionsMenu(): JSX.Element {
	const [isFieldsSelectorOpen, setIsFieldsSelectorOpen] = useState(false);
	const { options, config } = useOptionsMenu({
		sourcePage: SavedviewtypesSourceDTO.audit,
	});

	return (
		<>
			<LogsFormatOptionsMenu
				items={FORMAT_ITEMS}
				selectedOptionFormat={options.format}
				config={config}
				onOpenColumns={(): void => setIsFieldsSelectorOpen(true)}
			/>
			{config.fieldsSelector && (
				<FieldsSelector
					isOpen={isFieldsSelectorOpen}
					title="Edit columns"
					fields={config.fieldsSelector.value}
					onFieldsChange={config.fieldsSelector.onFieldsChange}
					onClose={(): void => setIsFieldsSelectorOpen(false)}
					signal={DataSource.LOGS}
					requiredFields={AUDIT_LOGS_REQUIRED_COLUMNS}
					fieldKeysConfig={AUDIT_FIELD_KEYS_CONFIG}
					allowCustomFields
				/>
			)}
		</>
	);
}
