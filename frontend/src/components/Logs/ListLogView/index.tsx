import { CSSProperties, memo, useCallback, useMemo } from 'react';
import { blue } from '@ant-design/colors';
import { Card } from 'antd';
import { Typography } from '@signozhq/ui/typography';
import cx from 'classnames';
import { VIEW_TYPES } from 'components/LogDetail/constants';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { ChangeViewFunctionType } from 'hooks/useHandleExplorerTabChange';
import { getSanitizedLogBody } from 'container/LogDetailedView/utils';
import { FontSize } from 'container/OptionsMenu/types';
import { useCopyLogLink } from 'hooks/logs/useCopyLogLink';
import { useIsBodyJsonEnabled } from 'hooks/logs/useIsBodyJsonEnabled';
import { useIsDarkMode } from 'hooks/useDarkMode';
// utils
import { FlatLogData, getLogFieldValue } from 'lib/logs/flatLogData';
import { getBodyDisplay } from 'lib/logs/logBody';
import { useTimezone } from 'providers/Timezone';
// interfaces
import { IField } from 'types/api/logs/fields';
import { ILog } from 'types/api/logs/log';
import { getActiveLogBackgroundColor } from 'utils/logs';
import { coerceToString, isScalarFieldValue } from 'utils/stringUtils';

// components
import AddToQueryHOC, { AddToQueryHOCProps } from '../AddToQueryHOC';
import LogLinesActionButtons from '../LogLinesActionButtons/LogLinesActionButtons';
import LogStateIndicator from '../LogStateIndicator/LogStateIndicator';
import { getLogIndicatorType } from '../LogStateIndicator/utils';
// styles
import styles from './ListLogView.module.scss';

import './ListLogView.styles.scss';

interface LogFieldProps {
	fieldKey: string;
	fieldValue: string;
	linesPerRow?: number;
	fontSize: FontSize;
}

type LogSelectedFieldProps = Omit<LogFieldProps, 'linesPerRow' | 'fieldValue'> &
	Pick<AddToQueryHOCProps, 'fieldValue'> &
	Partial<Pick<AddToQueryHOCProps, 'onAddToQuery'>>;

function LogGeneralField({
	fieldKey,
	fieldValue,
	linesPerRow = 1,
	fontSize,
}: LogFieldProps): JSX.Element {
	const html = useMemo(
		() => ({
			__html: getSanitizedLogBody(fieldValue, { shouldEscapeHtml: true }),
		}),
		[fieldValue],
	);

	return (
		<div className="log-field-container">
			<p className={cx('log-field-key', fontSize)} title={fieldKey}>
				{fieldKey}
			</p>
			<span className={cx('log-field-key-colon', fontSize)}>&nbsp;:&nbsp;</span>
			<div
				dangerouslySetInnerHTML={html}
				className={cx(styles.logText, 'log-value', fontSize, {
					[styles.logTextClamped]: linesPerRow > 1,
				})}
				style={{ '--log-lines-per-row': linesPerRow } as CSSProperties}
				title={fieldValue}
			/>
		</div>
	);
}

function LogSelectedField({
	fieldKey = '',
	fieldValue = '',
	onAddToQuery,
	fontSize,
}: LogSelectedFieldProps): JSX.Element {
	const fieldKeyText = (
		<Typography
			variant="paragraph"
			size="base"
			weight="regular"
			color="inherit"
			as="span"
			textOverflow="wrap"
		>
			<span
				style={{ color: blue[4] }}
				className={cx('selected-log-field-key', fontSize)}
			>
				{fieldKey}
			</span>
		</Typography>
	);

	return (
		<div className="log-selected-fields">
			{onAddToQuery ? (
				<AddToQueryHOC
					fieldKey={fieldKey}
					fieldValue={fieldValue}
					onAddToQuery={onAddToQuery}
					fontSize={fontSize}
				>
					{fieldKeyText}
				</AddToQueryHOC>
			) : (
				fieldKeyText
			)}
			<div className={cx('selected-log-kv', fontSize)}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="p"
					textOverflow="ellipsis"
					maxLines={1}
				>
					<span className={cx('selected-log-field-key', fontSize)}>{': '}</span>
					<span className={cx('selected-log-value', fontSize)}>
						{coerceToString(fieldValue) || "''"}
					</span>
				</Typography>
			</div>
		</div>
	);
}

type ListLogViewProps = {
	logData: ILog;
	selectedFields: IField[];
	onSetActiveLog: (
		log: ILog,
		selectedTab?: (typeof VIEW_TYPES)[keyof typeof VIEW_TYPES],
	) => void;
	onAddToQuery: AddToQueryHOCProps['onAddToQuery'];
	activeLog?: ILog | null;
	linesPerRow: number;
	fontSize: FontSize;
	handleChangeSelectedView?: ChangeViewFunctionType;
	isActiveLog?: boolean;
	onClearActiveLog?: () => void;
};

function ListLogView({
	logData,
	selectedFields,
	onSetActiveLog,
	onAddToQuery,
	activeLog,
	linesPerRow,
	fontSize,
	isActiveLog,
	onClearActiveLog,
}: ListLogViewProps): JSX.Element {
	const flattenLogData = useMemo(() => FlatLogData(logData), [logData]);
	const isBodyJsonEnabled = useIsBodyJsonEnabled();

	const { isHighlighted, isLogsExplorerPage, onLogCopy } = useCopyLogLink(
		logData.id,
	);
	const isReadOnlyLog = !isLogsExplorerPage;

	const isDarkMode = useIsDarkMode();

	const handleDetailedView = useCallback(() => {
		if (isActiveLog) {
			onClearActiveLog?.();
			return;
		}

		onSetActiveLog(logData);
	}, [logData, onSetActiveLog, isActiveLog, onClearActiveLog]);

	const handleShowContext = useCallback(
		(event: React.MouseEvent) => {
			event.preventDefault();
			event.stopPropagation();
			onSetActiveLog(logData, VIEW_TYPES.CONTEXT);
		},
		[logData, onSetActiveLog],
	);

	const updatedSelecedFields = useMemo(
		() => selectedFields.filter((e) => e.name !== 'id'),
		[selectedFields],
	);

	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	const timestampValue = useMemo(
		() =>
			typeof flattenLogData.timestamp === 'string'
				? formatTimezoneAdjustedTimestamp(
						flattenLogData.timestamp,
						DATE_TIME_FORMATS.ISO_DATETIME_MS,
					)
				: formatTimezoneAdjustedTimestamp(
						flattenLogData.timestamp / 1e6,
						DATE_TIME_FORMATS.ISO_DATETIME_MS,
					),
		[flattenLogData.timestamp, formatTimezoneAdjustedTimestamp],
	);

	const logType = getLogIndicatorType(logData);

	return (
		<>
			<Card
				className={styles.card}
				data-testid={`logs-list-row-${logData.id}`}
				data-active={isHighlighted || activeLog?.id === logData.id}
				data-font-size={fontSize}
				style={
					{
						'--log-active-background': getActiveLogBackgroundColor(
							isDarkMode,
							logType,
						),
					} as CSSProperties
				}
				onClick={handleDetailedView}
			>
				<div className="log-line">
					<LogStateIndicator
						fontSize={fontSize}
						severityText={logData.severity_text}
						severityNumber={logData.severity_number}
					/>
					<div className="log-line-content">
						<div className={styles.logContainer} data-font-size={fontSize}>
							{updatedSelecedFields.some((field) => field.name === 'body') && (
								<LogGeneralField
									fieldKey="Log"
									fieldValue={getBodyDisplay(logData.body)}
									linesPerRow={linesPerRow}
									fontSize={fontSize}
								/>
							)}
							{flattenLogData.stream && (
								<LogGeneralField
									fieldKey="Stream"
									fieldValue={flattenLogData.stream}
									fontSize={fontSize}
								/>
							)}
							{updatedSelecedFields.some((field) => field.name === 'timestamp') && (
								<LogGeneralField
									fieldKey="Timestamp"
									fieldValue={timestampValue}
									fontSize={fontSize}
								/>
							)}

							{updatedSelecedFields
								.filter((field) => !['timestamp', 'body'].includes(field.name))
								.map((field) => {
									const value = getLogFieldValue(logData, field.name, isBodyJsonEnabled);
									if (value == null) {
										return null;
									}
									const queryValue = isScalarFieldValue(value) ? value : undefined;
									return (
										<LogSelectedField
											key={field.name}
											fieldKey={field.name}
											fieldValue={queryValue ?? coerceToString(value)}
											onAddToQuery={queryValue === undefined ? undefined : onAddToQuery}
											fontSize={fontSize}
										/>
									);
								})}
						</div>
					</div>
				</div>

				{!isReadOnlyLog && (
					<LogLinesActionButtons
						handleShowContext={handleShowContext}
						onLogCopy={onLogCopy}
					/>
				)}
			</Card>
		</>
	);
}

ListLogView.defaultProps = {
	activeLog: null,
	handleChangeSelectedView: undefined,
};

LogGeneralField.defaultProps = {
	linesPerRow: 1,
};

export default memo(ListLogView);
