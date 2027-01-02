describe('basePath utilities', () => {
	const loadBasePath = async (
		href?: string,
	): Promise<typeof import('../basePath')> => {
		jest.resetModules();
		document.head.innerHTML = href ? `<base href="${href}">` : '';
		return import('../basePath');
	};

	afterEach(() => {
		document.head.innerHTML = '';
	});

	describe('with non-root base path (/signoz/)', () => {
		it('leaves protocol-relative external URLs unchanged', async () => {
			const { withBasePath, stripBasePath } = await loadBasePath('/signoz/');

			expect(withBasePath('//external.example.com/path')).toBe(
				'//external.example.com/path',
			);
			expect(stripBasePath('//external.example.com/signoz/foo')).toBe(
				'//external.example.com/signoz/foo',
			);
		});

		it('handles query and hash boundaries on bare base path', async () => {
			const { withBasePath, stripBasePath } = await loadBasePath('/signoz/');

			expect(withBasePath('/signoz?tab=logs')).toBe('/signoz?tab=logs');
			expect(withBasePath('/signoz#top')).toBe('/signoz#top');
			expect(withBasePath('/signozzz/logs')).toBe('/signoz/signozzz/logs');
			expect(withBasePath('/signozzz?tab=logs')).toBe('/signoz/signozzz?tab=logs');

			expect(stripBasePath('/signoz?tab=logs')).toBe('/?tab=logs');
			expect(stripBasePath('/signoz#top')).toBe('/#top');
			expect(stripBasePath('/signoz/?tab=logs')).toBe('/?tab=logs');
			expect(stripBasePath('/signozzz/logs')).toBe('/signozzz/logs');
		});

		it('handles mixed-case base path prefixes consistently', async () => {
			const { withBasePath, stripBasePath } = await loadBasePath('/signoz/');

			expect(withBasePath('/SigNoz/logs')).toBe('/SigNoz/logs');
			expect(withBasePath('/SigNoz?tab=logs')).toBe('/SigNoz?tab=logs');
			expect(withBasePath('/SigNoz#top')).toBe('/SigNoz#top');

			expect(stripBasePath('/SigNoz/logs')).toBe('/logs');
			expect(stripBasePath('/SigNoz?tab=logs')).toBe('/?tab=logs');
			expect(stripBasePath('/SigNoz#top')).toBe('/#top');
		});
	});
});
