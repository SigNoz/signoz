import { render, screen } from 'tests/test-utils';

import ChangeHistory from '../index';
import { pipelineData, pipelineDataHistory } from './testUtils';

describe('ChangeHistory test', () => {
	it('should render changeHistory correctly', () => {
		const { getAllByText, getByText } = render(
			<ChangeHistory pipelineData={pipelineData} />,
		);

		// change History table headers
		[
			'Version',
			'Deployment Stage',
			'Last Deploy Message',
			'Last Deployed Time',
			'Edited by',
		].forEach((text) => expect(getByText(text)).toBeInTheDocument());

		// table content
		expect(getAllByText('test-user')).toHaveLength(2);
		expect(getAllByText('Deployment was successful')).toHaveLength(2);
	});

	it('test deployment stage and icon based on history data', () => {
		const { getByText } = render(
			<ChangeHistory
				pipelineData={{
					...pipelineData,
					history: pipelineDataHistory,
				}}
			/>,
		);

		// assertion for different deployment stages
		expect(screen.getByTestId('deployment-icon-in-progress')).toBeInTheDocument();
		expect(getByText('In Progress')).toBeInTheDocument();

		expect(screen.getByTestId('deployment-icon-dirty')).toBeInTheDocument();
		expect(getByText('Dirty')).toBeInTheDocument();

		expect(screen.getByTestId('deployment-icon-failed')).toBeInTheDocument();
		expect(getByText('Failed')).toBeInTheDocument();

		expect(screen.getByTestId('deployment-icon-unknown')).toBeInTheDocument();
		expect(getByText('Unknown')).toBeInTheDocument();

		expect(screen.getAllByTestId('change-history-row')).toHaveLength(5);
	});
});
