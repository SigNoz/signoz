//@ts-nocheck

import { useEffect, useMemo, useRef } from 'react';
// eslint-disable-next-line no-restricted-imports
import { connect } from 'react-redux';
import Spinner from 'components/Spinner';
import TextToolTip from 'components/TextToolTip';
import ResourceAttributesFilter from 'container/ResourceAttributesFilter';
import useResourceAttribute from 'hooks/useResourceAttribute';
import { whilelistedKeys } from 'hooks/useResourceAttribute/config';
import { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { filterServiceMapSupportedQueries } from 'hooks/useResourceAttribute/utils';
import { getDetailedServiceMapItems, ServiceMapStore } from 'store/actions';
import { AppState } from 'store/reducers';
import { GlobalTime } from 'types/actions/globalTime';

import Map from './Map';

import styles from './ServiceMap.module.scss';

interface ServiceMapProps {
	serviceMap: ServiceMapStore;
	globalTime: GlobalTime;
	getDetailedServiceMapItems: (
		time: GlobalTime,
		queries: IResourceAttribute[],
	) => void;
}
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

function ServiceMap(props: ServiceMapProps): JSX.Element {
	const fgRef = useRef();

	const { getDetailedServiceMapItems, globalTime, serviceMap } = props;

	const { queries } = useResourceAttribute();

	const supportedQueries = useMemo(
		() => filterServiceMapSupportedQueries(queries),
		[queries],
	);

	useEffect(() => {
		/*
			Call the apis only when the route is loaded.
			Check this issue: https://github.com/SigNoz/signoz/issues/110
		 */
		getDetailedServiceMapItems(globalTime, supportedQueries);
	}, [globalTime, getDetailedServiceMapItems, supportedQueries]);

	useEffect(() => {
		fgRef.current && fgRef.current.d3Force('charge').strength(-400);
	});

	const renderBody = (): JSX.Element => {
		if (serviceMap.loading) {
			return <Spinner size="large" tip="Loading..." />;
		}

		if (serviceMap.items.length === 0) {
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

const mapStateToProps = (
	state: AppState,
): {
	serviceMap: serviceMapStore;
	globalTime: GlobalTime;
} => ({
	serviceMap: state.serviceMap,
	globalTime: state.globalTime,
});

export default connect(mapStateToProps, {
	getDetailedServiceMapItems,
})(ServiceMap);
