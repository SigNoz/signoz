import api from 'api';
import { Tags } from 'hooks/useResourceAttribute/types';

export interface ServicesMapItem {
	parent: string;
	child: string;
	callCount: number;
	callRate: number;
	errorRate: number;
	p99: number;
}

export interface DependencyGraphPayload {
	start: string;
	end: string;
	tags: Tags[];
}

const getDependencyGraph = async (
	payload: DependencyGraphPayload,
): Promise<ServicesMapItem[]> => {
	const response = await api.post<ServicesMapItem[]>(
		`/dependency_graph`,
		payload,
	);

	return response.data;
};

export default getDependencyGraph;
