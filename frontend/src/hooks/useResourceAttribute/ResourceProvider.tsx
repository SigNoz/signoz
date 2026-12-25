import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { getCurrentLocation } from 'lib/router/navigation';
import { useAppPathname } from 'lib/router/useAppPathname';
import { useAppSearchParam } from 'lib/router/useAppSearchParam';
import { QueryParams } from 'constants/query';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { encodeBase64 } from 'utils/base64';
import { isEqual } from 'lodash-es';

import { ResourceContext } from './context';
import {
	IResourceAttribute,
	IResourceAttributeProps,
	OptionsData,
} from './types';
import {
	createQuery,
	getResourceAttributeQueriesFromURL,
	getResourceDeploymentKeys,
	GetTagKeys,
	GetTagValues,
	mappingWithRoutesAndKeys,
	OperatorSchema,
} from './utils';

type ResourceStep = 'Idle' | 'TagKey' | 'Operator' | 'TagValue';
type ResourceEvent = 'NEXT' | 'onBlur' | 'RESET';

function ResourceProvider({ children }: Props): JSX.Element {
	const pathname = useAppPathname();
	const [loading, setLoading] = useState(true);
	const [selectedQuery, setSelectedQueries] = useState<string[]>([]);
	const [staging, setStaging] = useState<string[]>([]);
	const [queries, setQueries] = useState<IResourceAttribute[]>(
		getResourceAttributeQueriesFromURL(),
	);
	const [step, setStep] = useState<ResourceStep>('Idle');
	const { safeNavigate } = useSafeNavigate();
	const resourceAttributesParam = useAppSearchParam(
		QueryParams.resourceAttributes,
	);

	const [optionsData, setOptionsData] = useState<OptionsData>({
		mode: undefined,
		options: [],
	});

	// Watch for URL query changes
	useEffect(() => {
		const queriesFromUrl = getResourceAttributeQueriesFromURL();
		setQueries((prev) => (isEqual(prev, queriesFromUrl) ? prev : queriesFromUrl));
	}, [resourceAttributesParam]);

	const handleLoading = (isLoading: boolean): void => {
		setLoading(isLoading);
		if (isLoading) {
			setOptionsData({ mode: undefined, options: [] });
		}
	};

	const dispatchQueries = useCallback(
		(queries: IResourceAttribute[]): void => {
			const urlQuery = new URLSearchParams(getCurrentLocation().search);
			urlQuery.set(
				QueryParams.resourceAttributes,
				encodeBase64(JSON.stringify(queries)),
			);
			const generatedUrl = `${pathname}?${urlQuery.toString()}`;
			safeNavigate(generatedUrl);
			setQueries(queries);
		},
		[pathname, safeNavigate],
	);

	const loadTagKeys = (): void => {
		handleLoading(true);
		GetTagKeys()
			.then((tagKeys) => {
				const options = mappingWithRoutesAndKeys(pathname, tagKeys);
				setOptionsData({ options, mode: undefined });
			})
			.finally(() => {
				handleLoading(false);
			});
	};

	const loadTagValues = (): void => {
		handleLoading(true);
		GetTagValues(staging[0])
			.then((tagValuesOptions) =>
				setOptionsData({ options: tagValuesOptions, mode: 'multiple' }),
			)
			.finally(() => {
				handleLoading(false);
			});
	};

	const handleNext = (): void => {
		if (step === 'Idle') {
			loadTagKeys();
			setStep('TagKey');
		} else if (step === 'TagKey') {
			setOptionsData({ options: OperatorSchema, mode: undefined });
			setStep('Operator');
		} else if (step === 'Operator') {
			loadTagValues();
			setStep('TagValue');
		}
	};

	const handleOnBlur = (): void => {
		if (step === 'TagValue' && staging.length >= 2 && selectedQuery.length > 0) {
			const generatedQuery = createQuery([...staging, selectedQuery]);
			if (generatedQuery) {
				dispatchQueries([...queries, generatedQuery]);
			}
		}
		if (step !== 'Idle') {
			setSelectedQueries([]);
			setStaging([]);
			setStep('Idle');
		}
	};

	const send = (event: ResourceEvent): void => {
		if (event === 'RESET') {
			setStep('Idle');
			return;
		}
		if (event === 'NEXT') {
			handleNext();
			return;
		}
		if (event === 'onBlur') {
			handleOnBlur();
		}
	};

	const handleFocus = useCallback((): void => {
		if (step === 'Idle') {
			send('NEXT');
		}
	}, [step]);

	const handleBlur = useCallback((): void => {
		send('onBlur');
	}, [step, staging, selectedQuery, queries, dispatchQueries]);

	const handleChange = useCallback(
		(value: string | string[]): void => {
			if (!optionsData.mode) {
				setStaging((prevStaging) => prevStaging.concat(value));
				setSelectedQueries([]);
				send('NEXT');
				return;
			}

			setSelectedQueries([...value]);
		},
		[optionsData.mode, step, staging, pathname],
	);

	const handleEnvironmentChange = useCallback(
		(environments: string[]): void => {
			const staging = [getResourceDeploymentKeys(), 'IN'];

			const queriesCopy = queries.filter(
				(query) => query.tagKey !== getResourceDeploymentKeys(),
			);

			if (environments && Array.isArray(environments) && environments.length > 0) {
				const generatedQuery = createQuery([...staging, environments]);

				if (generatedQuery) {
					dispatchQueries([...queriesCopy, generatedQuery]);
				}
			} else {
				dispatchQueries([...queriesCopy]);
			}

			setStep('Idle');
		},
		[dispatchQueries, queries],
	);

	const handleClose = useCallback(
		(id: string): void => {
			dispatchQueries(queries.filter((queryData) => queryData.id !== id));
		},
		[dispatchQueries, queries],
	);

	const handleClearAll = useCallback(() => {
		setStep('Idle');
		dispatchQueries([]);
		setStaging([]);
		setQueries([]);
		setOptionsData({ mode: undefined, options: [] });
	}, [dispatchQueries]);

	const value: IResourceAttributeProps = useMemo(
		() => ({
			queries,
			staging,
			handleClearAll,
			handleClose,
			handleBlur,
			handleFocus,
			loading,
			handleChange,
			handleEnvironmentChange,
			selectedQuery,
			optionsData,
		}),
		[
			handleBlur,
			handleChange,
			handleEnvironmentChange,
			handleClearAll,
			handleClose,
			handleFocus,
			loading,
			staging,
			selectedQuery,
			optionsData,
			queries,
		],
	);

	return (
		<ResourceContext.Provider value={value}>{children}</ResourceContext.Provider>
	);
}

interface Props {
	children: ReactNode;
}

export default ResourceProvider;
