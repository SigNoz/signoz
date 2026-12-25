import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useAppLocation } from 'lib/router/useAppLocation';
import { Button } from '@signozhq/ui/button';
import Space from 'periscope/components/Space/Space';
import { Divider } from '@signozhq/ui/divider';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import getNextPrevId from 'api/errors/getNextPrevId';
import CodeEditor from 'components/CodeEditor';
import { ResizeTable } from 'components/ResizeTable';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import { getNanoSeconds } from 'container/AllError/utils';
import { useNotifications } from 'hooks/useNotifications';
import createQueryParams from 'lib/createQueryParams';
import { navigate } from 'lib/router/navigation';
import { isUndefined } from 'lodash-es';
import { urlKey } from 'pages/ErrorDetails/utils';
import { useTimezone } from 'providers/Timezone';
import { PayloadProps as GetByErrorTypeAndServicePayload } from 'types/api/errors/getByErrorTypeAndService';
import { isModifierKeyPressed } from 'utils/app';
import { openInNewTab } from 'utils/navigation';

import { keyToExclude } from './config';
import styles from './ErrorDetails.module.scss';

import './styles.scss';

function ErrorDetails(props: ErrorDetailsProps): JSX.Element {
	const { idPayload } = props;
	const { t } = useTranslation(['errorDetails', 'common']);
	const { search, pathname } = useAppLocation();

	const params = useMemo(() => new URLSearchParams(search), [search]);

	const errorId = params.get(urlKey.errorId);
	const serviceName = params.get(urlKey.serviceName);
	const errorType = params.get(urlKey.exceptionType);
	const timestamp = params.get(urlKey.timestamp);

	const { data: nextPrevData, isLoading: isNextPrevLoading } = useQuery({
		queryKey: [
			idPayload.errorId,
			idPayload.groupID,
			idPayload.timestamp,
			errorId,
			serviceName,
			errorType,
			timestamp,
		],

		queryFn: () =>
			getNextPrevId({
				errorID: errorId || idPayload.errorId,
				groupID: idPayload.groupID,
				timestamp: timestamp || getNanoSeconds(idPayload.timestamp),
			}),
	});

	const errorDetail = idPayload;

	const [stackTraceValue] = useState(errorDetail.exceptionStacktrace);

	const columns = useMemo(
		() => [
			{
				title: 'Key',
				width: 100,
				dataIndex: 'key',
				key: 'key',
			},
			{
				title: 'Value',
				dataIndex: 'value',
				width: 100,
				key: 'value',
			},
		],
		[],
	);

	const { notifications } = useNotifications();

	const onClickErrorIdHandler = async (
		id: string,
		timestamp: string,
	): Promise<void> => {
		try {
			if (id.length === 0) {
				notifications.error({
					message: 'Error Id cannot be empty',
				});
				return;
			}

			const queryParams = {
				groupId: idPayload.groupID,
				timestamp: getNanoSeconds(timestamp),
				errorId: id,
			};

			navigate(`${pathname}?${createQueryParams(queryParams)}`, { replace: true });
		} catch (error) {
			notifications.error({
				message: t('something_went_wrong'),
			});
		}
	};

	const data: { key: string; value: string }[] = Object.keys(errorDetail)
		.filter((e) => !keyToExclude.includes(e))
		.map((key) => ({
			key,
			value: errorDetail[key as keyof GetByErrorTypeAndServicePayload],
		}));

	const onClickTraceHandler = (event: React.MouseEvent): void => {
		logEvent('Exception: Navigate to trace detail page', {
			groupId: errorDetail?.groupID,
			spanId: errorDetail.spanID,
			traceId: errorDetail.traceID,
			exceptionId: errorDetail?.errorId,
		});
		const path = `/trace/${errorDetail.traceID}?spanId=${errorDetail.spanID}`;
		if (isModifierKeyPressed(event)) {
			openInNewTab(path);
		} else {
			navigate(path);
		}
	};

	const logEventCalledRef = useRef(false);
	useEffect(() => {
		if (!logEventCalledRef.current && !isUndefined(data)) {
			logEvent('Exception: Detail page visited', {
				groupId: errorDetail?.groupID,
				spanId: errorDetail.spanID,
				traceId: errorDetail.traceID,
				exceptionId: errorDetail?.errorId,
			});
			logEventCalledRef.current = true;
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [data]);

	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	return (
		<div className="error-details-container">
			<Typography
				variant="label"
				size="large"
				weight="bold"
				color="inherit"
				as="h4"
				marginY={4}
				textOverflow="wrap"
				testId="error-details-type"
			>
				{errorDetail.exceptionType}
			</Typography>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
				testId="error-details-message"
			>
				{errorDetail.exceptionMessage}
			</Typography>
			<Divider />

			<div className={styles.eventContainer}>
				<div>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
						testId="error-details-event-id"
					>
						Event {errorDetail.errorId}
					</Typography>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{formatTimezoneAdjustedTimestamp(
							errorDetail.timestamp,
							DATE_TIME_FORMATS.UTC_FULL,
						)}
					</Typography>
				</div>
				<div>
					<Space align="end" direction="horizontal">
						<Button
							variant="outlined"
							color="secondary"
							size="md"
							testId="error-details-older"
							loading={isNextPrevLoading}
							disabled={nextPrevData?.payload?.prevErrorID.length === 0}
							disabledTooltip={undefined}
							onClick={(): Promise<void> =>
								onClickErrorIdHandler(
									nextPrevData?.payload?.prevErrorID || '',
									nextPrevData?.payload?.prevTimestamp || '',
								)
							}
						>
							{t('older')}
						</Button>
						<Button
							variant="outlined"
							color="secondary"
							size="md"
							testId="error-details-newer"
							loading={isNextPrevLoading}
							disabled={nextPrevData?.payload?.nextErrorID.length === 0}
							disabledTooltip={undefined}
							onClick={(): Promise<void> =>
								onClickErrorIdHandler(
									nextPrevData?.payload?.nextErrorID || '',
									nextPrevData?.payload?.nextTimestamp || '',
								)
							}
						>
							{t('newer')}
						</Button>
					</Space>
				</div>
			</div>

			<div className={styles.dashedContainer}>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					{t('see_trace_graph')}
				</Typography>
				<Button
					variant="solid"
					color="primary"
					size="md"
					testId="error-details-view-trace"
					onClick={onClickTraceHandler}
				>
					{t('see_error_in_trace_graph')}
				</Button>
			</div>

			<Typography
				variant="label"
				size="large"
				weight="bold"
				color="inherit"
				as="h4"
				marginY={4}
				textOverflow="wrap"
			>
				{t('stack_trace')}
			</Typography>
			<div className="error-container" data-testid="error-details-stacktrace">
				<CodeEditor
					value={stackTraceValue}
					readOnly
					height="40vh"
					fontSize={16}
					lineHeight={22}
					wrapLines={false}
				/>
			</div>

			<div
				className={styles.editorContainer}
				data-testid="error-details-attributes-table"
			>
				<Space direction="vertical">
					<ResizeTable columns={columns} dataSource={data} />
				</Space>
			</div>
		</div>
	);
}

interface ErrorDetailsProps {
	idPayload: GetByErrorTypeAndServicePayload;
}

export default ErrorDetails;
