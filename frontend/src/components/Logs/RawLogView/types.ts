import { MouseEvent } from 'react';
import { VIEW_TYPES } from 'components/LogDetail/constants';
import { ChangeViewFunctionType } from 'hooks/useHandleExplorerTabChange';
import { FontSize } from 'container/OptionsMenu/types';
import { IField } from 'types/api/logs/fields';
import { ILog } from 'types/api/logs/log';
import { LogIndicatorData } from '../LogStateIndicator/utils';

export type RawLogViewData = Pick<ILog, 'id' | 'timestamp' | 'body'> &
	LogIndicatorData;

export interface RawLogViewProps<T extends RawLogViewData = ILog> {
	isActiveLog?: boolean;
	isReadOnly?: boolean;
	isTextOverflowEllipsisDisabled?: boolean;
	isHighlighted?: boolean;
	helpTooltip?: string;
	logType?: string;
	showActions?: boolean;
	data: T;
	linesPerRow: number;
	fontSize: FontSize;
	selectedFields?: IField[];
	getFieldValue?: (log: T, fieldName: string) => unknown;
	onLogClick?: (log: T, event: MouseEvent) => void;
	handleChangeSelectedView?: ChangeViewFunctionType;
	onSetActiveLog?: (
		log: T,
		selectedTab?: (typeof VIEW_TYPES)[keyof typeof VIEW_TYPES],
	) => void;
	onClearActiveLog?: () => void;
}

export interface RawLogContentProps {
	linesPerRow: number;
	fontSize: FontSize;
	$isReadOnly?: boolean;
	$isActiveLog?: boolean;
	$isDarkMode?: boolean;
	$isTextOverflowEllipsisDisabled?: boolean;
}
