export const PageLoading = ({ label = 'Loading' }: { label?: string }) => (
  <div className="mx-auto max-w-6xl px-5 py-12">
    <span className="sr-only">{label}</span>
    <div className="h-8 w-52 animate-pulse rounded-lg bg-slate-200" />
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
          key={index}
        />
      ))}
    </div>
  </div>
);

export const InlineSpinner = () => (
  <span
    aria-hidden="true"
    className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
  />
);
