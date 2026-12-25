import { useMemo, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Select, SelectItemKind } from '@signozhq/ui/select';
import Flex from 'periscope/components/Flex/Flex';
import OverflowInputToolTip from 'components/OverflowInputToolTip';
import {
	logsQueryFunctionOptions,
	metricQueryFunctionOptions,
	queryFunctionsTypesConfig,
} from 'constants/queryFunctionOptions';
import { debounce, isNil } from 'lodash-es';
import { X } from '@signozhq/icons';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';
import { QueryFunction } from 'types/api/v5/queryRange';
import { DataSource, QueryFunctionsTypes } from 'types/common/queryBuilder';
import { normalizeFunctionName } from 'utils/functionNameNormalizer';
import { usePopupContainer } from 'utils/selectPopupContainer';

interface FunctionProps {
	query: IBuilderQuery;
	funcData: QueryFunction;
	index: any;
	handleUpdateFunctionArgs: any;
	handleUpdateFunctionName: any;
	handleDeleteFunction: any;
}

export default function Function({
	query,
	funcData,
	index,
	handleUpdateFunctionArgs,
	handleUpdateFunctionName,
	handleDeleteFunction,
}: FunctionProps): JSX.Element {
	const container = usePopupContainer();
	// Normalize function name to handle backend response case sensitivity
	const normalizedFunctionName = normalizeFunctionName(funcData.name);
	const { showInput, disabled } =
		queryFunctionsTypesConfig[normalizedFunctionName];

	let functionValue;

	const hasValue = !isNil(funcData.args?.[0]?.value);

	if (hasValue) {
		functionValue = funcData.args?.[0]?.value;
	}

	const [value, setValue] = useState<string>(
		functionValue !== undefined ? String(functionValue) : '',
	);

	const debouncedhandleUpdateFunctionArgs = useMemo(
		() => debounce(handleUpdateFunctionArgs, 500),
		[handleUpdateFunctionArgs],
	);

	// update the logic when we start supporting functions for traces
	const functionOptions =
		query.dataSource === DataSource.LOGS
			? logsQueryFunctionOptions
			: metricQueryFunctionOptions;

	const disableRemoveFunction =
		normalizedFunctionName === QueryFunctionsTypes.ANOMALY;

	if (normalizedFunctionName === QueryFunctionsTypes.ANOMALY) {
		return <></>;
	}

	return (
		<Flex className="query-function">
			<Select
				aria-label="Function"
				placeholder="Select a function"
				value={normalizedFunctionName}
				disabled={disabled}
				disabledTooltip={undefined}
				width="10rem"
				container={container}
				onChange={(value): void => {
					handleUpdateFunctionName(funcData, index, value);
				}}
				items={functionOptions.map((option) => ({
					type: SelectItemKind.Item,
					value: option.value,
					label: option.label,
				}))}
			/>

			{showInput && (
				<OverflowInputToolTip
					autoFocus
					value={value}
					onChange={(event): void => {
						const newVal = event.target.value;
						setValue(newVal);
						debouncedhandleUpdateFunctionArgs(funcData, index, event.target.value);
					}}
					tooltipPlacement="top"
					minAutoWidth={70}
					maxAutoWidth={150}
				/>
			)}

			<Button
				variant="outlined"
				color="secondary"
				size="md"
				icon
				aria-label="Remove function"
				testId="query-function-delete-btn"
				disabled={disableRemoveFunction}
				disabledTooltip={undefined}
				onClick={(): void => {
					handleDeleteFunction(funcData, index);
				}}
			>
				<X size={12} />
			</Button>
		</Flex>
	);
}
