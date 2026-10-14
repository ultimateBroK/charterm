import React, { lazy, Suspense } from "react";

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

  return function DynamicComponent(props: React.ComponentProps<T>) {
    return (
      <Suspense fallback={LoadingFallback ? <LoadingFallback /> : null}>
        <LazyComponent {...props} />
      </Suspense>
    );
  };
}
