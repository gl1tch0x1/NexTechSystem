export default function ProductsLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-pulse">
      <div className="mb-6 space-y-2">
        <div className="h-4 w-40 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-8 w-72 rounded-lg bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar filter skeleton */}
        <aside className="hidden lg:block lg:col-span-3 space-y-4">
          <div className="h-[520px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <div className="h-5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-9 w-full rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="space-y-2.5 pt-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="h-4 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
              ))}
            </div>
          </div>
        </aside>

        {/* Product grid skeleton */}
        <div className="lg:col-span-9 space-y-6">
          <div className="h-14 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800" />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl bg-white dark:bg-[#0B101D] border border-slate-200/80 dark:border-slate-800 overflow-hidden"
              >
                <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-900" />
                <div className="p-4 space-y-3">
                  <div className="h-4 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-5 w-full rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-4 w-2/3 rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-9 w-full rounded-lg bg-slate-200 dark:bg-slate-800 mt-2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
