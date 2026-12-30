import { initialQueriesMap } from 'constants/queryBuilder';
import { COMPOSITE_QUERY_KEY } from 'lib/compositeQuery/constants';
import type { UrlParts } from 'lib/urlParams/types';
import { buildUrl, readUrl } from 'lib/urlParams/url';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { jsonAdapter } from './index';

const urlWith = (raw: string): UrlParts => ({
	query: new URLSearchParams({ [COMPOSITE_QUERY_KEY]: raw }),
	fragment: new URLSearchParams(),
});

const throughUrl = (url: UrlParts): UrlParts =>
	readUrl(new URL(buildUrl('/logs', url), 'http://localhost'));

const logsWithExpression = (expression: string): Query => ({
	...initialQueriesMap.logs,
	builder: {
		...initialQueriesMap.logs.builder,
		queryData: [
			{
				...initialQueriesMap.logs.builder.queryData[0],
				filter: { expression },
			},
		],
	},
});

const SPECIAL_EXPRESSIONS = [
	"body = 'hello world & foo=bar'",
	"body = '1+2=3'",
	"path='a+b'",
	"body='1e+5'",
	"body LIKE '%error%'",
	"url = '/a%20b?c=%7B'",
	`body = 'olá "quoted" # 日本'`,
];

describe('jsonAdapter', () => {
	it('encodes the query once', () => {
		const url = jsonAdapter.encode(initialQueriesMap.logs).query.toString();

		expect(url).toContain('%7B');
		expect(url).not.toContain('%257B');
	});

	it.each(SPECIAL_EXPRESSIONS)('round-trips %s', (expression) => {
		const query = logsWithExpression(expression);

		expect(
			jsonAdapter.decode(throughUrl(jsonAdapter.encode(query))),
		).toStrictEqual(query);
	});

	it.each(SPECIAL_EXPRESSIONS)(
		'reads %s from an older link encoded twice',
		(expression) => {
			const query = logsWithExpression(expression);
			const url = urlWith(encodeURIComponent(JSON.stringify(query)));

			expect(jsonAdapter.decode(throughUrl(url))).toStrictEqual(query);
		},
	);

	it('reads + as a space in a link encoded twice', () => {
		const query = logsWithExpression("body = 'hello world'");
		const raw = encodeURIComponent(JSON.stringify(query)).replace(/%20/g, '+');

		expect(jsonAdapter.decode(urlWith(raw))).toStrictEqual(query);
	});

	it.each([
		"k8s.pod.name = 'x' AND body = 'a b'",
		"body='code1e failed'",
		`body='"code1e failed"'`,
	])(
		'reads + as a space in %s from a link that lost its spaces',
		(expression) => {
			const query = { ...logsWithExpression(expression), step: 1e21 };
			const raw = JSON.stringify(query).replace(/ /g, '+');

			expect(jsonAdapter.decode(throughUrl(urlWith(raw)))).toStrictEqual(query);
		},
	);

	it('keeps + in a link encoded once that still has its spaces', () => {
		const query = logsWithExpression("path = 'a+b'");

		expect(jsonAdapter.decode(urlWith(JSON.stringify(query)))).toStrictEqual(
			query,
		);
	});

	it('round-trips a number written with an exponent', () => {
		const query = { ...initialQueriesMap.logs, step: 1e21 };

		expect(
			jsonAdapter.decode(throughUrl(jsonAdapter.encode(query))),
		).toStrictEqual(query);
	});

	it('returns a legacy query as it was written', () => {
		const legacy = {
			builder: {
				queryData: [
					{
						dataSource: 'logs',
						filters: {
							op: 'AND',
							items: [{ key: { key: 'x' }, op: '=', value: 'a' }],
						},
						having: [],
						aggregateOperator: 'count',
					},
				],
			},
		};

		expect(jsonAdapter.decode(urlWith(JSON.stringify(legacy)))).toStrictEqual(
			legacy,
		);
	});

	it.each(['', '[]', '"x"', '5', 'null', '{not json', '%7Bnot-json', '%'])(
		'returns null for %p',
		(raw) => {
			expect(jsonAdapter.decode(urlWith(raw))).toBeNull();
		},
	);
});
