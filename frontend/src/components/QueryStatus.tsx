import { AlertCircle, RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export const GridSkeleton = ({ count = 8, className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4' }: { count?: number; className?: string }) => (
  <div className={className} aria-busy="true" aria-label="Loading">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="rounded-xl bg-card p-3">
        <Skeleton className="aspect-square w-full rounded-lg mb-3" />
        <Skeleton className="h-4 w-3/4 mb-2" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    ))}
  </div>
);

export const ListSkeleton = ({ rows = 6 }: { rows?: number }) => (
  <div className="space-y-2" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <Skeleton key={i} className="h-14 w-full rounded-lg" />
    ))}
  </div>
);

export const ErrorState = ({ message, onRetry }: { message?: string; onRetry?: () => void }) => (
  <div role="alert" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card/50 py-10 text-center">
    <AlertCircle className="h-8 w-8 text-destructive" />
    <p className="text-sm text-muted-foreground">{message ?? 'Something went wrong while loading this section.'}</p>
    {onRetry && (
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm text-foreground hover:bg-surface-hover transition-colors"
      >
        <RefreshCw className="h-4 w-4" /> Try again
      </button>
    )}
  </div>
);
