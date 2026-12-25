import { useMemo } from 'react';
import { ResizeTable, type ResizeTableColumn } from 'components/ResizeTable';
import FieldRenderer from 'container/LogDetailedView/FieldRenderer';

import styles from './EventsContent.module.scss';

export function EventContents({
	data,
}: {
	data: Record<string, string> | undefined;
}): JSX.Element {
	const tableData = useMemo(
		() =>
			data ? Object.keys(data).map((key) => ({ key, value: data[key] })) : [],
		[data],
	);

	const columns: ResizeTableColumn<(typeof tableData)[number]>[] = [
		{
			title: 'Key',
			dataIndex: 'key',
			key: 'key',
			width: 50,
			render: (field: string): JSX.Element => <FieldRenderer field={field} />,
		},
		{
			title: 'Value',
			dataIndex: 'value',
			key: 'value',
			width: 50,
			ellipsis: true,
			render: (field: string): JSX.Element => <FieldRenderer field={field} />,
		},
	];

	return (
		<ResizeTable
			columns={columns}
			dataSource={tableData}
			pagination={false}
			showHeader={false}
			className={styles.eventContentContainer}
		/>
	);
}
