import { TooltipProvider } from '@signozhq/ui/tooltip';
import { FeatureKeys } from 'constants/features';
import { initialQueryAIWithType } from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import { buildRuleUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';
import { denyPermissions } from 'lib/authz/utils/authz-test-utils';
import { defaultPostableAlertRuleV2 } from 'container/CreateAlert/constants';
import { getCreateAlertLocalStateFromAlertDef } from 'container/CreateAlert/utils';
import { getActiveBuilder } from 'lib/query/builderSlot';
import { mockAppLocation } from 'tests/router-mocks';
import {
	featureFlagsWith,
	fireEvent,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import * as rulesHook from '../../../../api/generated/services/rules';
import * as createAlertContext from '../../context';
import { CreateAlertProvider } from '../../context';
import type { ICreateAlertContextProps } from '../../context/types';
import { createMockAlertContextState } from '../../EvaluationSettings/__tests__/testUtils';
import CreateAlertHeader from '../CreateAlertHeader';
import { HISTORY_TAB_LOCK_TOOLTIP } from '../useAlertHeaderLock';

jest.spyOn(rulesHook, 'useCreateRule').mockReturnValue({
	mutate: jest.fn(),
	isLoading: false,
} as any);
jest.spyOn(rulesHook, 'useTestRule').mockReturnValue({
	mutate: jest.fn(),
	isLoading: false,
} as any);
jest.spyOn(rulesHook, 'useUpdateRuleByID').mockReturnValue({
	mutate: jest.fn(),
	isLoading: false,
} as any);

jest.mock('uplot', () => {
	const paths = {
		spline: jest.fn(),
		bars: jest.fn(),
	};
	const uplotMock = jest.fn(() => ({
		paths,
	}));
	return {
		paths,
		default: uplotMock,
	};
});

mockAppLocation({ search: '' });

jest.mock('lib/authz/hooks/useAuthZ/useAuthZ');

beforeEach(() => {
	denyPermissions();
});

const ENTER_ALERT_RULE_NAME_PLACEHOLDER = 'Enter alert rule name';

const renderCreateAlertHeader = (): ReturnType<typeof render> =>
	render(
		<CreateAlertProvider initialAlertType={AlertTypes.METRICS_BASED_ALERT}>
			<CreateAlertHeader />
		</CreateAlertProvider>,
	);

describe('CreateAlertHeader', () => {
	it('renders the header with title', () => {
		renderCreateAlertHeader();
		expect(screen.getByText('New Alert Rule')).toBeInTheDocument();
	});

	it('renders name input with placeholder', () => {
		renderCreateAlertHeader();
		const nameInput = screen.getByPlaceholderText(
			ENTER_ALERT_RULE_NAME_PLACEHOLDER,
		);
		expect(nameInput).toBeInTheDocument();
	});

	it('renders LabelsInput component', () => {
		renderCreateAlertHeader();
		expect(screen.getByText('+ Add labels')).toBeInTheDocument();
	});

	it('updates name when typing in name input', () => {
		renderCreateAlertHeader();
		const nameInput = screen.getByPlaceholderText(
			ENTER_ALERT_RULE_NAME_PLACEHOLDER,
		);

		fireEvent.change(nameInput, { target: { value: 'Test Alert' } });

		expect(nameInput).toHaveValue('Test Alert');
	});

	it('renders the header with title when isEditMode is true', () => {
		render(
			<CreateAlertProvider
				isEditMode
				initialAlertType={AlertTypes.METRICS_BASED_ALERT}
				initialAlertState={getCreateAlertLocalStateFromAlertDef(
					defaultPostableAlertRuleV2,
				)}
			>
				<CreateAlertHeader />
			</CreateAlertProvider>,
		);
		expect(screen.queryByText('New Alert Rule')).not.toBeInTheDocument();
		expect(
			screen.getByPlaceholderText(ENTER_ALERT_RULE_NAME_PLACEHOLDER),
		).toHaveValue('TEST_ALERT');
	});

	it('should reject a label key used as a group by in an AI query', async () => {
		const user = userEvent.setup();
		const mockSetAlertState = jest.fn() as jest.MockedFunction<
			ICreateAlertContextProps['setAlertState']
		>;
		const alertStateSpy = jest
			.spyOn(createAlertContext, 'useCreateAlertState')
			.mockReturnValue(
				createMockAlertContextState({
					alertType: AlertTypes.AI_TRACES_BASED_ALERT,
					setAlertState: mockSetAlertState,
				}),
			);
		const aiBuilder = getActiveBuilder(initialQueryAIWithType);
		const aiQuery: Query = {
			...initialQueryAIWithType,
			builder_ai_query: {
				...aiBuilder,
				queryData: [
					{
						...aiBuilder.queryData[0],
						groupBy: [{ key: 'service.name', type: 'resource' }],
					},
				],
			},
		};

		render(<CreateAlertHeader />, undefined, {
			queryBuilderOverrides: { currentQuery: aiQuery },
		});
		await user.click(screen.getByTestId('alert-add-label-button'));
		await user.type(
			screen.getByTestId('alert-add-label-input'),
			'service.name:foo{Enter}',
		);

		expect(mockSetAlertState).not.toHaveBeenCalledWith(
			expect.objectContaining({ type: 'SET_ALERT_LABELS' }),
		);

		alertStateSpy.mockRestore();
	});

	describe('authz', () => {
		const RULE_ID = 'rule-1';
		const renderEdit = (): void => {
			render(
				<CreateAlertProvider
					isEditMode
					ruleId={RULE_ID}
					initialAlertType={AlertTypes.METRICS_BASED_ALERT}
					initialAlertState={getCreateAlertLocalStateFromAlertDef(
						defaultPostableAlertRuleV2,
					)}
				>
					<CreateAlertHeader />
				</CreateAlertProvider>,
			);
		};
		const nameField = (): HTMLElement =>
			screen.getByPlaceholderText(ENTER_ALERT_RULE_NAME_PLACEHOLDER);

		it('locks renaming and relabelling a saved rule without update', () => {
			denyPermissions(buildRuleUpdatePermission(RULE_ID));
			renderEdit();

			expect(nameField()).toBeDisabled();
			expect(screen.getByTestId('alert-add-label-button')).toHaveAttribute(
				'aria-disabled',
				'true',
			);
			expect(screen.getByTestId('label-remove-severity')).toBeDisabled();
		});

		it('lets a saved rule be renamed and relabelled with update', () => {
			renderEdit();

			expect(nameField()).toBeEnabled();
			expect(screen.getByTestId('alert-add-label-button')).not.toHaveAttribute(
				'aria-disabled',
				'true',
			);
			expect(screen.getByTestId('label-remove-severity')).toBeEnabled();
		});

		describe('on the alert details tabs', () => {
			const renderEditOnTab = (pathname: string, isFlagOn: boolean): void => {
				mockAppLocation({ pathname });
				render(
					<TooltipProvider delay={0}>
						<CreateAlertProvider
							isEditMode
							ruleId={RULE_ID}
							initialAlertType={AlertTypes.METRICS_BASED_ALERT}
							initialAlertState={getCreateAlertLocalStateFromAlertDef(
								defaultPostableAlertRuleV2,
							)}
						>
							<CreateAlertHeader />
						</CreateAlertProvider>
					</TooltipProvider>,
					undefined,
					{
						appContextOverrides: {
							featureFlags: featureFlagsWith(
								FeatureKeys.USE_NOTIFICATION_TEMPLATE,
								isFlagOn,
							),
						},
					},
				);
			};

			afterEach(() => {
				mockAppLocation({ search: '' });
			});

			it('locks renaming and relabelling on the History tab with the flag on', async () => {
				const user = userEvent.setup(NO_DELAY_USER_EVENT);
				renderEditOnTab(ROUTES.ALERT_HISTORY, true);

				expect(nameField()).toBeDisabled();
				const addLabel = screen.getByTestId('alert-add-label-button');
				expect(addLabel).toHaveAttribute('aria-disabled', 'true');

				await user.hover(addLabel);

				await expect(
					screen.findByText(HISTORY_TAB_LOCK_TOOLTIP),
				).resolves.toBeInTheDocument();
			});

			it('leaves the Overview tab editable with the flag on', () => {
				renderEditOnTab(ROUTES.ALERT_OVERVIEW, true);

				expect(nameField()).toBeEnabled();
				expect(screen.getByTestId('alert-add-label-button')).not.toHaveAttribute(
					'aria-disabled',
					'true',
				);
			});

			it('leaves the History tab editable with the flag off', () => {
				renderEditOnTab(ROUTES.ALERT_HISTORY, false);

				expect(nameField()).toBeEnabled();
				expect(screen.getByTestId('alert-add-label-button')).not.toHaveAttribute(
					'aria-disabled',
					'true',
				);
			});
		});

		it('never locks naming a new rule', () => {
			denyPermissions(buildRuleUpdatePermission(RULE_ID));
			renderCreateAlertHeader();

			expect(nameField()).toBeEnabled();
		});
	});
});
