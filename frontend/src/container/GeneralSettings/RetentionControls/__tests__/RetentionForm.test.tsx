import setRetentionApiV2 from 'api/settings/setRetentionV2';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { render, screen, userEvent, waitFor, within } from 'tests/test-utils';
import { IDiskType } from 'types/api/disks/getDisks';
import {
	PayloadPropsLogs,
	PayloadPropsMetrics,
	PayloadPropsTraces,
} from 'types/api/settings/getRetention';

import RetentionForm from '../RetentionForm';

// Mock dependencies
jest.mock('api/settings/setRetentionV2');

const mockNotifications = {
	error: jest.fn(),
	success: jest.fn(),
};

jest.mock('hooks/useNotifications', () => ({
	useNotifications: (): { notifications: typeof mockNotifications } => ({
		notifications: mockNotifications,
	}),
}));

jest.mock('hooks/useComponentPermission', () => ({
	__esModule: true,
	default: jest.fn(() => [true]),
}));

jest.mock('hooks/useGetTenantLicense', () => ({
	useGetTenantLicense: jest.fn(() => ({
		isCloudUser: false,
	})),
}));

// Mock data
const mockMetricsRetention: PayloadPropsMetrics = {
	metrics_ttl_duration_hrs: 168,
	metrics_move_ttl_duration_hrs: -1,
	status: '',
};

const mockTracesRetention: PayloadPropsTraces = {
	traces_ttl_duration_hrs: 168,
	traces_move_ttl_duration_hrs: -1,
	status: '',
};

const mockLogsRetentionWithS3: PayloadPropsLogs = {
	version: 'v2',
	default_ttl_days: 30,
	cold_storage_ttl_days: 24,
	status: '',
};

const mockLogsRetentionWithoutS3: PayloadPropsLogs = {
	version: 'v2',
	default_ttl_days: 30,
	cold_storage_ttl_days: -1,
	status: '',
};

const mockDisksWithS3: IDiskType[] = [
	{
		name: 'default',
		type: 's3',
	},
];

const mockDisksWithObjectStorage: IDiskType[] = [
	{
		name: 'default',
		type: 'ObjectStorage',
	},
];

const mockDisksWithoutS3: IDiskType[] = [
	{
		name: 'default',
		type: 'local',
	},
];

const getLogsRow = (): HTMLElement => screen.getByTestId('logs-retention-row');

describe('RetentionForm - S3 Logs Retention', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		(setRetentionApiV2 as jest.Mock).mockResolvedValue({
			httpStatusCode: 200,
			data: { message: 'success' },
		});
	});

	describe('Test 1: S3 Enabled - Only Days in Dropdown', () => {
		it('should show only Days option for S3 retention', async () => {
			const user = userEvent.setup();
			render(
				<RetentionForm
					metricsTtlValuesPayload={mockMetricsRetention}
					tracesTtlValuesPayload={mockTracesRetention}
					logsTtlValuesPayload={mockLogsRetentionWithS3}
					getAvailableDiskPayload={mockDisksWithS3}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			const logsRow = getLogsRow();
			expect(logsRow).toBeInTheDocument();

			// Find all inputs in the Logs row - there should be 2 (total retention + S3)
			expect(
				within(logsRow).getByTestId('logs-total-retention-field'),
			).toBeInTheDocument();
			expect(
				within(logsRow).getByTestId('logs-s3-retention-field'),
			).toBeInTheDocument();

			// Click the S3 dropdown to open it
			await user.click(screen.getByTestId('logs-s3-retention-unit'));

			// Wait for dropdown options to appear and verify only "Days" is available
			await expect(
				screen.findByTestId('logs-s3-retention-unit-item-day'),
			).resolves.toHaveTextContent('Days');
			expect(
				screen.queryByTestId('logs-s3-retention-unit-item-hr'),
			).not.toBeInTheDocument();
			expect(
				screen.queryByTestId('logs-s3-retention-unit-item-month'),
			).not.toBeInTheDocument();
		});

		it('should send correct API payload for S3 retention', async () => {
			const user = userEvent.setup();
			render(
				<RetentionForm
					metricsTtlValuesPayload={mockMetricsRetention}
					tracesTtlValuesPayload={mockTracesRetention}
					logsTtlValuesPayload={mockLogsRetentionWithS3}
					getAvailableDiskPayload={mockDisksWithS3}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			const s3Input = screen.getByTestId('logs-s3-retention-field');

			// Change S3 retention value to 5 days
			await user.clear(s3Input);
			await user.type(s3Input, '5');

			const saveButton = screen.getByTestId('logs-retention-save-button');
			expect(saveButton).not.toHaveAttribute('aria-disabled', 'true');
			await user.click(saveButton);

			// Wait for modal to appear and click OK
			await user.click(await screen.findByTestId('logs-retention-dialog-confirm'));

			// Verify API was called with correct payload
			await waitFor(() => {
				expect(setRetentionApiV2).toHaveBeenCalledWith({
					type: 'logs',
					defaultTTLDays: 30,
					coldStorageVolume: 's3',
					coldStorageDurationDays: 5,
					ttlConditions: [],
				});
			});
		});

		it('should recognize ObjectStorage disk type as S3 enabled', async () => {
			render(
				<RetentionForm
					metricsTtlValuesPayload={mockMetricsRetention}
					tracesTtlValuesPayload={mockTracesRetention}
					logsTtlValuesPayload={mockLogsRetentionWithS3}
					getAvailableDiskPayload={mockDisksWithObjectStorage}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			// Verify S3 field is visible
			const logsRow = getLogsRow();
			expect(
				within(logsRow).getByTestId('logs-total-retention-field'),
			).toBeInTheDocument();
			expect(
				within(logsRow).getByTestId('logs-s3-retention-field'),
			).toBeInTheDocument();
		});
	});

	describe('Test 2: S3 Disabled - Field Hidden', () => {
		it('should hide S3 retention field and send empty S3 values to API', async () => {
			const user = userEvent.setup();
			render(
				<RetentionForm
					metricsTtlValuesPayload={mockMetricsRetention}
					tracesTtlValuesPayload={mockTracesRetention}
					logsTtlValuesPayload={mockLogsRetentionWithoutS3}
					getAvailableDiskPayload={mockDisksWithoutS3}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			const logsRow = getLogsRow();
			expect(logsRow).toBeInTheDocument();

			// Only 1 input should be visible (total retention, no S3)
			expect(
				within(logsRow).queryByTestId('logs-s3-retention-field'),
			).not.toBeInTheDocument();

			// Change total retention value
			const totalInput = within(logsRow).getByTestId('logs-total-retention-field');

			// First, change the dropdown to Days (it defaults to Months)
			await user.click(screen.getByTestId('logs-total-retention-unit'));

			// Find and click the Days option
			await user.click(
				await screen.findByTestId('logs-total-retention-unit-item-day'),
			);

			// Now change the value
			await user.clear(totalInput);
			await user.type(totalInput, '60');

			const saveButton = screen.getByTestId('logs-retention-save-button');
			expect(saveButton).not.toHaveAttribute('aria-disabled', 'true');
			await user.click(saveButton);

			// Wait for modal to appear and click OK
			await user.click(await screen.findByTestId('logs-retention-dialog-confirm'));

			// Verify API was called with empty S3 values (60 days)
			await waitFor(() => {
				expect(setRetentionApiV2).toHaveBeenCalledWith({
					type: 'logs',
					defaultTTLDays: 60,
					coldStorageVolume: '',
					coldStorageDurationDays: 0,
					ttlConditions: [],
				});
			});
		});
	});

	describe('Test 3: Save & Reload - Correct Display', () => {
		it('should display retention values correctly after converting from hours', () => {
			render(
				<RetentionForm
					metricsTtlValuesPayload={mockMetricsRetention}
					tracesTtlValuesPayload={mockTracesRetention}
					logsTtlValuesPayload={mockLogsRetentionWithS3}
					getAvailableDiskPayload={mockDisksWithS3}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			// Total retention: 30 days = 1 month (displays as 1 Month)
			expect(screen.getByTestId('logs-total-retention-field')).toHaveValue(1);

			// S3 retention: 24 days
			expect(screen.getByTestId('logs-s3-retention-field')).toHaveValue(24);

			// Verify dropdowns: total shows Months, S3 shows Days
			expect(screen.getByTestId('logs-total-retention-unit')).toHaveTextContent(
				'Months',
			);
			expect(screen.getByTestId('logs-s3-retention-unit')).toHaveTextContent(
				'Days',
			);
		});
	});

	describe('Test 4: Save Button State with S3 Disabled', () => {
		it('should disable save button when cold_storage_ttl_days is -1 and no changes made', async () => {
			const user = userEvent.setup();
			render(
				<RetentionForm
					metricsTtlValuesPayload={mockMetricsRetention}
					tracesTtlValuesPayload={mockTracesRetention}
					logsTtlValuesPayload={mockLogsRetentionWithoutS3}
					getAvailableDiskPayload={mockDisksWithS3}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			const logsRow = getLogsRow();
			expect(logsRow).toBeInTheDocument();

			const saveButton = screen.getByTestId('logs-retention-save-button');
			expect(logsRow).toContainElement(saveButton);

			// Verify save button is disabled on initial load
			expect(saveButton).toHaveAttribute('aria-disabled', 'true');

			// Find the total retention input
			const totalInput = within(logsRow).getByTestId('logs-total-retention-field');

			// Change total retention value to trigger button enable
			await user.clear(totalInput);
			await user.type(totalInput, '60');

			// Button should now be enabled after change
			expect(saveButton).not.toHaveAttribute('aria-disabled', 'true');

			// Revert to original value (30 days displays as 1 Month)
			await user.clear(totalInput);
			await user.type(totalInput, '1');

			// Button should be disabled again (back to original state)
			expect(saveButton).toHaveAttribute('aria-disabled', 'true');
		});
	});

	describe('Cloud User Rendering', () => {
		beforeEach(() => {
			(useGetTenantLicense as jest.Mock).mockReturnValue({
				isCloudUser: true,
			});
		});

		it('should not render save buttons for cloud users', () => {
			render(
				<RetentionForm
					metricsTtlValuesPayload={mockMetricsRetention}
					tracesTtlValuesPayload={mockTracesRetention}
					logsTtlValuesPayload={mockLogsRetentionWithS3}
					getAvailableDiskPayload={mockDisksWithS3}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			['metrics', 'traces', 'logs'].forEach((type) => {
				expect(
					screen.queryByTestId(`${type}-retention-save-button`),
				).not.toBeInTheDocument();
			});
		});
	});

	describe('Non-cloud user rendering', () => {
		beforeEach(() => {
			(useGetTenantLicense as jest.Mock).mockReturnValue({
				isCloudUser: false,
			});
		});

		it('should render save buttons for non-cloud users', () => {
			render(
				<RetentionForm
					metricsTtlValuesPayload={mockMetricsRetention}
					tracesTtlValuesPayload={mockTracesRetention}
					logsTtlValuesPayload={mockLogsRetentionWithS3}
					getAvailableDiskPayload={mockDisksWithS3}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			// Save buttons should be visible for non-cloud users (these are from retentions)
			['metrics', 'traces', 'logs'].forEach((type) => {
				expect(
					screen.getByTestId(`${type}-retention-save-button`),
				).toHaveTextContent('retention_save_button.success');
			});
		});

		it('keeps the Save label while a retention change is pending', () => {
			render(
				<RetentionForm
					metricsTtlValuesPayload={{ ...mockMetricsRetention, status: 'pending' }}
					tracesTtlValuesPayload={{ ...mockTracesRetention, status: 'pending' }}
					logsTtlValuesPayload={{ ...mockLogsRetentionWithS3, status: 'pending' }}
					getAvailableDiskPayload={mockDisksWithS3}
					metricsTtlValuesRefetch={jest.fn()}
					tracesTtlValuesRefetch={jest.fn()}
					logsTtlValuesRefetch={jest.fn()}
				/>,
			);

			['metrics', 'traces', 'logs'].forEach((type) => {
				expect(
					screen.getByTestId(`${type}-retention-save-button`),
				).toHaveTextContent('retention_save_button.success');
			});
		});
	});
});
