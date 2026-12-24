//@ts-nocheck

import { useEffect, useMemo, useRef } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { Card } from 'antd';
import Spinner from 'components/Spinner';
import TextToolTip from 'components/TextToolTip';
import ResourceAttributesFilter from 'container/ResourceAttributesFilter';
import useResourceAttribute from 'hooks/useResourceAttribute';
import { whilelistedKeys } from 'hooks/useResourceAttribute/config';
import { filterServiceMapSupportedQueries } from 'hooks/useResourceAttribute/utils';
import { AppState } from 'store/reducers';
import styled from 'styled-components';
import { GlobalReducer } from 'types/reducer/globalTime';

import Map from './Map';
import { useServiceMap } from './useServiceMap';

const Container = styled.div`
	.force-graph-container {
		overflow: scroll;
	}

	.force-graph-container .graph-tooltip {
		background: black;
		padding: 1px;
		.keyval {
			display: flex;
			.key {
				margin-right: 4px;
			}
			.val {
				margin-left: auto;
			}
		}
	}
`;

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
	const fgRef = useRef();

	const globalTime = useSelector<AppState, GlobalReducer>(
		(state) => state.globalTime,
	);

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
			return <Card data-testid="service-map-empty">No Service Found</Card>;
		}

		return <Map fgRef={fgRef} serviceMap={serviceMap} />;
	};

	return (
		<Container className="service-map-container" data-testid="service-map">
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
		</Container>
	);
}

export default ServiceMap;
