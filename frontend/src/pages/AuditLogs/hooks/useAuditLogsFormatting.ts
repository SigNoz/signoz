import { useCallback, useMemo } from 'react';
import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { FontSize, LogViewMode } from 'container/OptionsMenu/types';
import { usePreferenceContext } from 'providers/preferences/context/PreferenceContextProvider';

interface AuditLogsFormatting {
	format: LogViewMode;
	maxLines: number;
	fontSize: FontSize;
	setFormat: (format: LogViewMode) => void;
	setMaxLines: (maxLines: number) => void;
	setFontSize: (fontSize: FontSize) => void;
}

export function useAuditLogsFormatting(): AuditLogsFormatting {
	const { preferences, updateFormatting } =
		usePreferenceContext()[SavedviewtypesSourceDTO.audit];

	const format = preferences?.formatting?.format ?? 'table';
	const maxLines = preferences?.formatting?.maxLines ?? 1;
	const fontSize = preferences?.formatting?.fontSize ?? FontSize.SMALL;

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
