import { CharStreams, CommonTokenStream } from 'antlr4';
import { formatValueForExpression } from 'components/QueryBuilderV2/utils';
import { OPERATORS } from 'constants/antlrQueryConstants';
import FilterQueryLexer from 'parser/FilterQueryLexer';
import { IQueryPair, IToken } from 'types/antlrQueryTypes';
import { extractQueryPairs } from 'utils/queryContextUtils';

import {
	INFRA_MONITORING_ATTR_KEYS,
	InfraMonitoringEntity,
} from '../constants';

/** The attribute that names one record of a category. */
const PRIMARY_KEY: Record<InfraMonitoringEntity, string> = {
	[InfraMonitoringEntity.CLUSTERS]: INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
	[InfraMonitoringEntity.NAMESPACES]:
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
	[InfraMonitoringEntity.NODES]: INFRA_MONITORING_ATTR_KEYS.K8S_NODE_NAME,
	[InfraMonitoringEntity.PODS]: INFRA_MONITORING_ATTR_KEYS.K8S_POD_UID,
	[InfraMonitoringEntity.CONTAINERS]:
		INFRA_MONITORING_ATTR_KEYS.K8S_CONTAINER_NAME,
	[InfraMonitoringEntity.DEPLOYMENTS]:
		INFRA_MONITORING_ATTR_KEYS.K8S_DEPLOYMENT_NAME,
	[InfraMonitoringEntity.STATEFULSETS]:
		INFRA_MONITORING_ATTR_KEYS.K8S_STATEFULSET_NAME,
	[InfraMonitoringEntity.DAEMONSETS]:
		INFRA_MONITORING_ATTR_KEYS.K8S_DAEMONSET_NAME,
	[InfraMonitoringEntity.JOBS]: INFRA_MONITORING_ATTR_KEYS.K8S_JOB_NAME,
	[InfraMonitoringEntity.VOLUMES]:
		INFRA_MONITORING_ATTR_KEYS.K8S_PERSISTENT_VOLUME_CLAIM_NAME,
	[InfraMonitoringEntity.HOSTS]: INFRA_MONITORING_ATTR_KEYS.HOST_NAME,
};

/**
 * Attributes each list endpoint can be filtered by, broadest first so a built
 * expression reads cluster to container. Only keys the category's metrics
 * actually carry belong here.
 */
const FILTERABLE_KEYS: Record<InfraMonitoringEntity, string[]> = {
	[InfraMonitoringEntity.CLUSTERS]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
	],
	[InfraMonitoringEntity.NODES]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NODE_NAME,
	],
	[InfraMonitoringEntity.NAMESPACES]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
	],
	[InfraMonitoringEntity.DEPLOYMENTS]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_DEPLOYMENT_NAME,
	],
	[InfraMonitoringEntity.STATEFULSETS]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_STATEFULSET_NAME,
	],
	[InfraMonitoringEntity.DAEMONSETS]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_DAEMONSET_NAME,
	],
	[InfraMonitoringEntity.JOBS]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_JOB_NAME,
	],
	[InfraMonitoringEntity.VOLUMES]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NODE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_STATEFULSET_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_POD_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_POD_UID,
		INFRA_MONITORING_ATTR_KEYS.K8S_PERSISTENT_VOLUME_CLAIM_NAME,
	],
	[InfraMonitoringEntity.PODS]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NODE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_DEPLOYMENT_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_STATEFULSET_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_DAEMONSET_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_JOB_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_POD_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_POD_UID,
	],
	[InfraMonitoringEntity.CONTAINERS]: [
		INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_NODE_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_DEPLOYMENT_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_STATEFULSET_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_DAEMONSET_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_JOB_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_POD_NAME,
		INFRA_MONITORING_ATTR_KEYS.K8S_POD_UID,
		INFRA_MONITORING_ATTR_KEYS.K8S_CONTAINER_NAME,
	],
	[InfraMonitoringEntity.HOSTS]: [],
};

/** Dropdown order: what a resource usually contains, then what contains it. */
const DISPLAY_ORDER: InfraMonitoringEntity[] = [
	InfraMonitoringEntity.PODS,
	InfraMonitoringEntity.CONTAINERS,
	InfraMonitoringEntity.DEPLOYMENTS,
	InfraMonitoringEntity.STATEFULSETS,
	InfraMonitoringEntity.DAEMONSETS,
	InfraMonitoringEntity.JOBS,
	InfraMonitoringEntity.VOLUMES,
	InfraMonitoringEntity.NODES,
	InfraMonitoringEntity.NAMESPACES,
	InfraMonitoringEntity.CLUSTERS,
];

export type EntityAttributes = Record<string, string>;

/** The attribute a category's display name belongs under. */
const NAME_KEY: Partial<Record<InfraMonitoringEntity, string>> = {
	[InfraMonitoringEntity.PODS]: INFRA_MONITORING_ATTR_KEYS.K8S_POD_NAME,
};

export function getEntityIdAttributeKey(
	category: InfraMonitoringEntity,
): string {
	return PRIMARY_KEY[category];
}

export function getEntityNameAttributeKey(
	category: InfraMonitoringEntity,
): string {
	return NAME_KEY[category] ?? PRIMARY_KEY[category];
}

function matchingKeys(
	target: InfraMonitoringEntity,
	attributes: EntityAttributes,
): string[] {
	return FILTERABLE_KEYS[target].filter((key) => !!attributes[key]);
}

/**
 * The attribute that ties a target to the drawer's resource: the resource
 * itself when the target's records belong to it (the containers of this pod),
 * otherwise the target's own name as the resource knows it (the node this pod
 * runs on). Null when neither holds, which leaves the target scoped only by
 * the ancestors the two share.
 */
function relationKey(
	source: InfraMonitoringEntity,
	target: InfraMonitoringEntity,
	attributes: EntityAttributes,
): string | null {
	if (target === source) {
		return null;
	}

	const keys = matchingKeys(target, attributes);

	if (keys.includes(PRIMARY_KEY[source])) {
		return PRIMARY_KEY[source];
	}

	return keys.includes(PRIMARY_KEY[target]) ? PRIMARY_KEY[target] : null;
}

/**
 * Every category the drawer's resource can scope a list of, which for a
 * kubernetes resource is all of them: where no closer relation exists the two
 * still share a cluster. A target is left out only when nothing is shared at
 * all, so a list is never asked for unscoped.
 */
export function getRelatedCategories(
	source: InfraMonitoringEntity,
	attributes: EntityAttributes,
): InfraMonitoringEntity[] {
	return DISPLAY_ORDER.filter(
		(target) =>
			target !== source &&
			buildRelatedFilterClauses(source, target, attributes).length > 0,
	);
}

/**
 * Cluster and namespace ride along with the relation itself, the way other
 * observability tools scope these lists: a pod's deployment is read as that
 * deployment, in that namespace, in that cluster.
 */
const SCOPE_KEYS = [
	INFRA_MONITORING_ATTR_KEYS.K8S_CLUSTER_NAME,
	INFRA_MONITORING_ATTR_KEYS.K8S_NAMESPACE_NAME,
];

export interface RelatedFilterClause {
	key: string;
	value: string;
}

/**
 * Scope clauses, broadest first. The last carries the relation where one
 * exists; without one the list is scoped to the shared ancestors, which reads
 * as "beside this resource" rather than "belonging to it".
 */
export function buildRelatedFilterClauses(
	source: InfraMonitoringEntity,
	target: InfraMonitoringEntity,
	attributes: EntityAttributes,
): RelatedFilterClause[] {
	const key = relationKey(source, target, attributes);

	const scope = SCOPE_KEYS.filter(
		(scopeKey) =>
			scopeKey !== key &&
			FILTERABLE_KEYS[target].includes(scopeKey) &&
			!!attributes[scopeKey],
	);

	return (key ? [...scope, key] : scope).map((clauseKey) => ({
		key: clauseKey,
		value: attributes[clauseKey] as string,
	}));
}

export function formatRelatedFilterClause(clause: RelatedFilterClause): string {
	return `${clause.key} = ${formatValueForExpression(clause.value)}`;
}

export function buildRelatedFilterExpression(
	source: InfraMonitoringEntity,
	target: InfraMonitoringEntity,
	attributes: EntityAttributes,
): string {
	return buildRelatedFilterClauses(source, target, attributes)
		.map(formatRelatedFilterClause)
		.join(' AND ');
}

export function resolveRelatedCategory(
	source: InfraMonitoringEntity,
	attributes: EntityAttributes,
	requested: string | null,
): InfraMonitoringEntity | null {
	const related = getRelatedCategories(source, attributes);
	const match = related.find((target) => target === requested);

	return match ?? related[0] ?? null;
}

/**
 * Key offsets of the clauses a prefix NOT negates. Null when the expression is
 * not a plain AND of clauses (it has an OR, or a NOT over a group), so no
 * subset of its clauses means the same thing.
 */
function findNegatedKeyStarts(
	expression: string,
	pairs: IQueryPair[],
): Set<number> | null {
	const tokenStream = new CommonTokenStream(
		new FilterQueryLexer(CharStreams.fromString(expression)),
	);
	tokenStream.fill();

	const tokens = (tokenStream.tokens as IToken[]).filter(
		(token) => token.channel === 0 && token.type !== FilterQueryLexer.EOF,
	);
	const keyStarts = new Set(pairs.map((pair) => pair.position.keyStart));
	const negated = new Set<number>();

	for (let index = 0; index < tokens.length; index += 1) {
		const token = tokens[index];

		if (token.type === FilterQueryLexer.OR) {
			return null;
		}

		const previous = tokens[index - 1];
		const followsKey =
			previous?.type === FilterQueryLexer.KEY && keyStarts.has(previous.start);

		if (token.type === FilterQueryLexer.NOT && !followsKey) {
			const next = tokens[index + 1];

			if (next?.type === FilterQueryLexer.LPAREN) {
				return null;
			}

			if (next?.type === FilterQueryLexer.KEY) {
				negated.add(next.start);
			}
		}
	}

	return negated;
}

export function carryOverListFilters(
	expression: string,
	target: InfraMonitoringEntity,
): string {
	if (!expression.trim()) {
		return '';
	}

	const pairs = extractQueryPairs(expression);
	const negatedKeyStarts = findNegatedKeyStarts(expression, pairs);

	if (!negatedKeyStarts) {
		return '';
	}

	const supported = new Set(FILTERABLE_KEYS[target]);

	return pairs
		.filter(
			(pair) =>
				supported.has(pair.key) &&
				!negatedKeyStarts.has(pair.position.keyStart) &&
				pair.operator.toUpperCase() !== OPERATORS.BETWEEN,
		)
		.map((pair) => {
			const end = pair.position.valueEnd ?? pair.position.operatorEnd;

			return expression.slice(pair.position.keyStart, end + 1).trim();
		})
		.filter(Boolean)
		.join(' AND ');
}
