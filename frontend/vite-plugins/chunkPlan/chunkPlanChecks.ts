import type { Plugin } from 'vite';

import { buildModel } from './buildModel';
import { checkMembership } from './checkMembership';
import { MAX_GRAPH_REQUESTS, PLAN_TARGET } from './constants';
import { normalizeOutput } from './normalizeOutput';
import { pageRequests } from './pageRequests';
import { plannedCycles } from './plannedCycles';
import type { ChunkGraph, ChunkPlan, PageModules } from './types';

export interface PlannedBuild {
	root: string;
	pass1: ChunkGraph;
	plan: ChunkPlan;
	pages: PageModules;
}

/** Fails pass 2 when it does not match the plan; warns about pages over budget. */
export function chunkPlanChecks({
	root,
	pass1,
	plan,
	pages,
}: PlannedBuild): Plugin {
	return {
		name: 'signoz:chunk-plan-checks',
		buildStart(): void {
			const merged = plan.groups.reduce((sum, g) => sum + g.files.length, 0);
			this.info(
				`chunk plan: ${merged} lazy chunks merged into ${plan.groups.length} groups (target ${PLAN_TARGET}, ${plan.stop})`,
			);
			if (plan.stop !== 'target') {
				this.warn(
					`chunk plan: stopped (${plan.stop}) before every page reached ${PLAN_TARGET} requests`,
				);
			}
		},
		writeBundle(_options, bundle): void {
			// Worker sub-builds run the same plugins and have no index.html.
			if (!bundle['index.html']) {
				return;
			}
			const pass2 = normalizeOutput(Object.values(bundle), root);
			const membership = checkMembership(pass1, plan.groups, pass2);
			if (membership.length) {
				this.error(
					`chunk plan: pass 2 chunks differ from the plan:\n${membership.slice(0, 10).join('\n')}`,
				);
			}
			const cycles = plannedCycles(pass2, new Set(plan.moduleGroup.keys()));
			if (cycles.length) {
				this.error(
					`chunk plan: planned chunks are in import cycles:\n${cycles
						.slice(0, 5)
						.map((c) => c.join(' -> '))
						.join('\n')}`,
				);
			}
			const requests = Object.entries(pageRequests(buildModel(pass2, pages)));
			const over = requests
				.filter(([, count]) => count > MAX_GRAPH_REQUESTS)
				.map(([page, count]) => `${page} ${count}`);
			if (over.length) {
				this.warn(
					`chunk plan: pages over ${MAX_GRAPH_REQUESTS} requests: ${over.join(', ')}`,
				);
			}
			const max = Math.max(0, ...requests.map(([, count]) => count));
			this.info(
				`chunk plan: pass 2 matches the plan; at most ${max} requests per page`,
			);
		},
	};
}
