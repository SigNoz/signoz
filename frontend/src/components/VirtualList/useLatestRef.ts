import { MutableRefObject, useLayoutEffect, useRef } from 'react';

export function useLatestRef<T>(value: T): MutableRefObject<T> {
	const ref = useRef(value);
	useLayoutEffect(() => {
		ref.current = value;
	});
	return ref;
}
