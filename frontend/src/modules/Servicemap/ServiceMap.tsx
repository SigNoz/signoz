//@ts-nocheck

import { useEffect, useMemo, useRef } from 'react';
import Spinner from 'components/Spinner';
import TextToolTip from 'components/TextToolTip';
import ResourceAttributesFilter from 'container/ResourceAttributesFilter';
import useResourceAttribute from 'hooks/useResourceAttribute';
import { whilelistedKeys } from 'hooks/useResourceAttribute/config';
import { filterServiceMapSupportedQueries } from 'hooks/useResourceAttribute/utils';
import { useGlobalTimeStore } from 'store/globalTime/globalTimeStore';

import Map from './Map';
import styles from './ServiceMap.module.scss';
import { useServiceMap } from './useServiceMap';

interface graphNode {
	id: string;
	group: number;
}
interface graphLink {
	source: string;
	target: string;
	value: number;
	callRate: number;
	errorRate: number;
	p99: number;
}
export interface graphDataType {
	nodes: graphNode[];
	links: graphLink[];
}

function ServiceMap(): JSX.Element {
	const fgRef = useRef(undefined);

	// Not useAppTimeRange: the refresh button re-applies the same custom range.
	const globalTime = useGlobalTimeStore((state) => state.appliedMinMax);

	const { queries } = useResourceAttribute();

	const supportedQueries = useMemo(
		() => filterServiceMapSupportedQueries(queries),
		[queries],
	);

	/*
		The apis are called only when the route is loaded.
		Check this issue: https://github.com/SigNoz/signoz/issues/110
	 */
	const items = useServiceMap(globalTime, supportedQueries);
	const serviceMap = useMemo(() => ({ items }), [items]);

	useEffect(() => {
		fgRef.current && fgRef.current.d3Force('charge').strength(-400);
	});

	const renderBody = (): JSX.Element => {
		if (!items) {
			return <Spinner size="large" tip="Loading..." />;
		}

		if (items.length === 0) {
			return (
				<div className={styles.emptyState} data-testid="service-map-empty">
					No Service Found
				</div>
			);
		}

		return <Map fgRef={fgRef} serviceMap={serviceMap} />;
	};

	return (
		<div
			className={`${styles.container} service-map-container`}
			data-testid="service-map"
		>
			<ResourceAttributesFilter
				suffixIcon={
					<TextToolTip
						{...{
							text: `Currently, service map supports filtering of ${whilelistedKeys.join(
								', ',
							)} only, in resource attributes`,
						}}
					/>
				}
			/>

			{renderBody()}
		</div>
	);
}

export default ServiceMap;
