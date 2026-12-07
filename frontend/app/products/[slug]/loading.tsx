export default function ProductDetailLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10 animate-pulse">
      <div className="h-4 w-64 rounded bg-slate-200 dark:bg-slate-800" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 bg-white dark:bg-slate-900/90 p-6 sm:p-8 rounded-3xl border border-slate-200/90 dark:border-slate-800/90">
        {/* Left gallery skeleton */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[4/3] w-full rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800" />
          <div className="flex items-center gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800" />
            ))}
          </div>
        </div>

        {/* Right details skeleton */}
        <div className="lg:col-span-6 space-y-5">
          <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-9 w-5/6 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-20 w-full rounded-xl bg-slate-100 dark:bg-slate-800/60" />
          <div className="h-24 w-full rounded-2xl bg-slate-100 dark:bg-slate-950/70" />
          <div className="flex gap-3 pt-2">
            <div className="h-12 flex-1 rounded-xl bg-blue-600/20" />
            <div className="h-12 flex-1 rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      </div>
    </div>
  );
}
