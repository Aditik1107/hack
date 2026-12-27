import React from 'react';

export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="relative min-h-screen overflow-hidden pt-24 pb-20 sm:pt-28">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-ambient-grid opacity-45" />
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Sidebar skeleton */}
          <div className="lg:col-span-3">
            <div className="glass-panel animate-pulse rounded-3xl p-5 shadow-glass">
              <div className="h-3 w-28 rounded bg-line-subtle/15" />
              <div className="mt-2 h-5 w-40 rounded bg-line-subtle/20" />
              <div className="mt-6 space-y-2.5">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="h-10 rounded-xl bg-line-subtle/10" />
                ))}
              </div>
            </div>
          </div>

          {/* Main content skeleton */}
          <div className="space-y-6 lg:col-span-9">
            <div className="flex flex-col justify-between gap-4 border-b border-line-subtle/10 pb-6 sm:flex-row sm:items-center">
              <div className="animate-pulse space-y-2.5">
                <div className="h-5 w-44 rounded-full bg-line-subtle/15" />
                <div className="h-8 w-72 rounded-xl bg-line-subtle/20" />
                <div className="h-4 w-80 max-w-full rounded bg-line-subtle/10" />
              </div>
              <div className="h-14 w-36 animate-pulse rounded-2xl bg-line-subtle/15" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="glass-panel animate-pulse rounded-2xl p-5">
                  <div className="h-3 w-24 rounded bg-line-subtle/15" />
                  <div className="mt-3 h-7 w-16 rounded bg-line-subtle/20" />
                  <div className="mt-2 h-3 w-32 rounded bg-line-subtle/10" />
                </div>
              ))}
            </div>

            <div className="glass-panel animate-pulse rounded-3xl p-6 shadow-glass">
              <div className="h-5 w-48 rounded bg-line-subtle/20" />
              <div className="mt-4 h-3 w-full rounded-full bg-line-subtle/15" />
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-2xl bg-line-subtle/10" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
