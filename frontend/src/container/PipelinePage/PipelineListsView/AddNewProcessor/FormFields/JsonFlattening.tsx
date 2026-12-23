import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { Info } from '@signozhq/icons';
import { InputField } from '@signozhq/ui/input';
import { Switch } from '@signozhq/ui/switch';
import { Tooltip } from '@signozhq/ui/tooltip';
import { ModalFooterTitle } from 'container/PipelinePage/styles';
import Space from 'periscope/components/Space/Space';
import Flex from 'periscope/components/Flex/Flex';
import { ProcessorData } from 'types/api/pipeline/def';

import { PREDEFINED_MAPPING, ProcessorFormValues } from '../config';
import KeyValueList from './KeyValueList';

import './JsonFlattening.styles.scss';

interface JsonFlatteningProps {
	label: string;
	selectedProcessorData?: ProcessorData;
}

function JsonFlattening({
	label,
	selectedProcessorData,
}: JsonFlatteningProps): JSX.Element {
	const { control, setValue } = useFormContext<ProcessorFormValues>();
	const [enableFlattening, enablePaths, mapping] = useWatch({
		control,
		name: ['enable_flattening', 'enable_paths', 'mapping'],
	});

	const handleEnableMappingChange = (checked: boolean): void => {
		setValue(
			'mapping',
			checked ? selectedProcessorData?.mapping || PREDEFINED_MAPPING : undefined,
		);
	};

	return (
		<>
			<Space>
				<Switch
					color="primary"
					textPlacement="right"
					testId="enable-flattening-switch"
					value={!!enableFlattening}
					onChange={(checked: boolean): void =>
						setValue('enable_flattening', checked)
					}
				/>
				<ModalFooterTitle>{label}</ModalFooterTitle>
			</Space>

			{enableFlattening && (
				<div className="json-flattening-form">
					<Space>
						<Switch
							color="primary"
							textPlacement="right"
							testId="enable-paths-switch"
							value={!!enablePaths}
							onChange={(checked: boolean): void => setValue('enable_paths', checked)}
						/>
						Enable Paths
					</Space>

					{enablePaths && (
						<Controller
							control={control}
							name="path_prefix"
							render={({ field }): JSX.Element => (
								<InputField
									{...field}
									value={field.value ?? ''}
									label="Path Prefix"
									placeholder="Path Prefix"
									testId="path-prefix-input"
								/>
							)}
						/>
					)}

					<Space>
						<Switch
							color="primary"
							textPlacement="right"
							value={!!mapping}
							onChange={handleEnableMappingChange}
						/>
						<Flex gap="8px" align="center">
							Enable Mapping
							<Tooltip title="The order of filled keys will determine the priority of keys i.e. earlier keys have higher precedence">
								<span>
									<Info size="md" />
								</span>
							</Tooltip>
						</Flex>
					</Space>

					{mapping && (
						<KeyValueList
							value={mapping}
							onChange={(newMapping): void => setValue('mapping', newMapping)}
						/>
					)}
				</div>
			)}
		</>
	);
}

JsonFlattening.defaultProps = {
	selectedProcessorData: undefined,
};

export default JsonFlattening;
