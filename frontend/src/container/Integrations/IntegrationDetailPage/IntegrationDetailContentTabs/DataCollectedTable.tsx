import { useState } from 'react';
import { Pagination } from '@signozhq/ui/pagination';
import { Typography } from '@signozhq/ui/typography';

import './IntegrationDetailContentTabs.styles.scss';

const PAGE_SIZE = 20;

interface DataCollectedTableProps {
	testId: string;
	columns: { key: string; title: string }[];
	rows: Record<string, string | undefined>[];
}

function DataCollectedTable({
	testId,
	columns,
	rows,
}: DataCollectedTableProps): JSX.Element {
	const [page, setPage] = useState(1);

	const firstRow = (page - 1) * PAGE_SIZE;
	const pageRows = rows.slice(firstRow, firstRow + PAGE_SIZE);

	return (
		<>
			<div className="data-collected-table" data-testid={testId}>
				<table>
					<thead>
						<tr>
							{columns.map(({ key, title }) => (
								<th key={key} scope="col">
									<Typography
										variant="uppercase"
										size="base"
										weight="medium"
										color="main"
										as="span"
										display="block"
										align="start"
										textOverflow="wrap"
									>
										{title}
									</Typography>{' '}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{pageRows.map((row, index) => (
							// eslint-disable-next-line react/no-array-index-key
							<tr key={firstRow + index}>
								{columns.map(({ key }) => (
									<td key={key}>
										<Typography
											variant="paragraph"
											size="base"
											weight="regular"
											color="main"
											as="span"
											display="block"
											align="start"
											textOverflow="wrap"
										>
											{row[key]}
										</Typography>
									</td>
								))}
							</tr>
						))}
						{rows.length === 0 && (
							<tr>
								<td colSpan={columns.length}>
									<Typography
										variant="paragraph"
										size="base"
										weight="regular"
										color="secondary"
										as="span"
										display="block"
										align="center"
										textOverflow="wrap"
									>
										No data
									</Typography>{' '}
								</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>
			{rows.length > PAGE_SIZE && (
				<div className="data-collected-pagination">
					<Pagination
						testId={`${testId}-pagination`}
						total={rows.length}
						current={page}
						pageSize={PAGE_SIZE}
						onPageChange={setPage}
						showTotal={false}
					/>
				</div>
			)}
		</>
	);
}

export default DataCollectedTable;
