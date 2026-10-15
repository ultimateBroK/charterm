import React, { lazy, Suspense, useState, useEffect } from "react";

export interface DynamicOptions {
  loading?: React.ComponentType;
  ssr?: boolean;
}

export default function dynamic<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T } | T>,
  options?: DynamicOptions
) {
  const LazyComponent = lazy(async () => {
    const loaded = await loader();
    if ("default" in loaded && loaded.default) {
      return { default: loaded.default };
    }
    return { default: loaded as T };
  });

  const LoadingFallback = options?.loading;
  const isSsrDisabled = options?.ssr === false;

  return function DynamicComponent(props: React.ComponentProps<T>) {
    const [isMounted, setIsMounted] = useState(!isSsrDisabled);

    useEffect(() => {
      if (isSsrDisabled) {
        setIsMounted(true);
      }
    }, []);

    if (isSsrDisabled && !isMounted) {
      return LoadingFallback ? <LoadingFallback /> : null;
    }

    return (
      <Suspense fallback={LoadingFallback ? <LoadingFallback /> : null}>
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}
