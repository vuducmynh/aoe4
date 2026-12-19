import { Suspense, type ReactNode } from "react";

interface ViewSuspenseProps {
  children: ReactNode;
  label?: string;
}

/**
 * Shared Suspense boundary for App Router views using `useSearchParams()`.
 * Preserves stable vertical layout while client search params hydrate.
 */
export function ViewSuspense({
  children,
  label = "Đang tải...",
}: ViewSuspenseProps) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="h-9 w-9 animate-pulse rounded-xl border border-border bg-surface-secondary" />
          <p className="text-xs font-medium text-muted">{label}</p>
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
