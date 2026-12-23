interface KeyedColumn {
	key?: string | number | bigint;
}

interface GeneratorResizeTableColumnsProp<C extends KeyedColumn> {
	baseColumnOptions: C[];
	dynamicColumnOption: { key: string; columnOption: Partial<C> }[];
}

export const generatorResizeTableColumns = <C extends KeyedColumn>({
	baseColumnOptions,
	dynamicColumnOption,
}: GeneratorResizeTableColumnsProp<C>): C[] =>
	baseColumnOptions.map((config) => {
		const extraConfig = dynamicColumnOption.find(
			(dynamicConfigItem) => dynamicConfigItem.key === config.key,
		);
		return {
			...config,
			...extraConfig?.columnOption,
		};
	});
