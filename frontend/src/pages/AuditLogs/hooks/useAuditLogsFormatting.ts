import { useCallback, useMemo } from 'react';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { FontSize, LogViewMode } from 'container/OptionsMenu/types';
import { DEFAULT_LOGS_FORMATTING } from 'providers/preferences/constants';
import { usePreferenceContext } from 'providers/preferences/context/PreferenceContextProvider';

import { UseAuditLogsFormattingReturn } from '../types';

export function useAuditLogsFormatting(): UseAuditLogsFormattingReturn {
	const { preferences, updateFormatting } =
		usePreferenceContext()[SavedviewtypesSourceDTO.audit];

	const format =
		preferences?.formatting?.format ?? DEFAULT_LOGS_FORMATTING.format;
	const maxLines =
		preferences?.formatting?.maxLines ?? DEFAULT_LOGS_FORMATTING.maxLines;
	const fontSize =
		preferences?.formatting?.fontSize ?? DEFAULT_LOGS_FORMATTING.fontSize;

	const setFormat = useCallback(
		(next: LogViewMode): void =>
			updateFormatting({ format: next, maxLines, fontSize }),
		[updateFormatting, maxLines, fontSize],
	);
	const setMaxLines = useCallback(
		(next: number): void =>
			updateFormatting({ format, maxLines: next, fontSize }),
		[updateFormatting, format, fontSize],
	);
	const setFontSize = useCallback(
		(next: FontSize): void =>
			updateFormatting({ format, maxLines, fontSize: next }),
		[updateFormatting, format, maxLines],
	);

	return useMemo(
		() => ({ format, maxLines, fontSize, setFormat, setMaxLines, setFontSize }),
		[format, maxLines, fontSize, setFormat, setMaxLines, setFontSize],
	);
}
