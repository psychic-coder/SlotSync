import { Link } from 'react-router-dom';
import type { Resource } from '../types';

const typeLabel: Record<Resource['type'], string> = {
  ROOM: 'Meeting room',
  LAB: 'Lab',
  EQUIPMENT: 'Equipment',
};

export const ResourceCard = ({ resource }: { resource: Resource }) => (
  <article className="group flex min-h-56 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
    <div className="flex items-start justify-between gap-3">
      <span className="rounded-full bg-sky-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-sky-800">
        {typeLabel[resource.type]}
      </span>
      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
        Up to {resource.capacity}
      </span>
    </div>
    <h2 className="mt-5 text-lg font-semibold tracking-tight text-slate-950">
      {resource.name}
    </h2>
    <p className="mt-2 text-sm text-slate-500">
      Open {resource.openHour}:00–{resource.closeHour}:00 UTC · Max{' '}
      {resource.maxDurationMins} min
    </p>
    <Link
      className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-semibold text-sky-700 group-hover:text-sky-900"
      to={`/resources/${resource._id}`}
    >
      Check availability <span aria-hidden="true">→</span>
    </Link>
  </article>
);
