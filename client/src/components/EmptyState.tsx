import type { ReactNode } from 'react';

export const EmptyState = ({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-sky-50 text-xl text-sky-700">
      ◇
    </div>
    <h3 className="font-semibold text-slate-900">{title}</h3>
    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
      {message}
    </p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);
