/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

export type ServiceRow = {
	id: string;
	service: string;
	endpoint: string;
	latency: string;
	owner: string;
};

export const rows: ServiceRow[] = [
	{
		id: 'checkout',
		service: 'checkout-service',
		endpoint: 'POST /api/v1/checkout',
		latency: '184 ms',
		owner: 'Payments platform',
	},
	{
		id: 'catalog',
		service: 'catalog-service',
		endpoint: 'GET /api/v2/products/{productId}/availability',
		latency: '96 ms',
		owner: 'Storefront experience',
	},
	{
		id: 'identity',
		service: 'identity-service',
		endpoint: 'POST /api/v1/session/refresh',
		latency: '242 ms',
		owner: 'Identity and access management',
	},
];

export const LATENCIES = rows.map((row) => row.latency);

export const LARGE_ROW_COUNT = 5_000;

export const largeRows: ServiceRow[] = Array.from(
	{ length: LARGE_ROW_COUNT },
	(_, index) => {
		const row = rows[index % rows.length];
		return {
			...row,
			id: `${row.id}-${index}`,
			service: `${row.service}-${index}`,
		};
	},
);
