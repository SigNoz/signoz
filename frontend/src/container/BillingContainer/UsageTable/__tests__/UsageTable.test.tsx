import { render, screen } from 'tests/test-utils';

import { UsageRow } from '../types';
import UsageTable from '../UsageTable';

const row: UsageRow = {
	key: '00',
	name: 'Logs',
	unit: 'GB',
	dataIngested: '10 GB',
	pricePerUnit: '0.3',
	cost: '$ 3',
};

describe('UsageTable', () => {
	it('drops the previous rows when the usage becomes empty', () => {
		const { rerender } = render(<UsageTable data={[row]} isLoading={false} />);
		expect(screen.getByTestId('billing-usage-row-00')).toBeInTheDocument();

		rerender(<UsageTable data={[]} isLoading={false} />);

		expect(screen.queryByTestId('billing-usage-row-00')).not.toBeInTheDocument();
		expect(screen.getByTestId('billing-usage-empty')).toBeInTheDocument();
	});
});
