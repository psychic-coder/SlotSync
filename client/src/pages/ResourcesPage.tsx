import { useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { PageLoading } from '../components/Loading';
import { ResourceCard } from '../components/ResourceCard';
import { useResources } from '../hooks/useResources';
import type { ResourceType } from '../types';

const types: Array<'ALL' | ResourceType> = ['ALL', 'ROOM', 'LAB', 'EQUIPMENT'];

const typeLabel: Record<'ALL' | ResourceType, string> = {
  ALL: 'All spaces',
  ROOM: 'Rooms',
  LAB: 'Labs',
  EQUIPMENT: 'Equipment',
};

export const ResourcesPage = () => {
  const { data: resources, loading, error, refetch } = useResources();
  const [type, setType] = useState<(typeof types)[number]>('ALL');
  const [search, setSearch] = useState('');

  const filteredResources = useMemo(
    () =>
      resources.filter((resource) => {
        const matchesType = type === 'ALL' || resource.type === type;
        const matchesSearch = resource.name
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesType && matchesSearch;
      }),
    [resources, search, type],
  );

  if (loading) return <PageLoading label="Loading resources" />;

  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-9 text-white sm:px-9 sm:py-11">
        <div className="absolute -right-10 -top-32 h-72 w-72 rounded-full border border-white/10" />
        <div className="absolute -right-2 -top-24 h-56 w-56 rounded-full border border-white/10" />
        <div className="relative max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-300">
            Book a better workday
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Find your next space.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
            Browse real-time availability for campus rooms, labs, and equipment.
            Pick a slot that works for you.
          </p>
        </div>
        <div className="relative mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row">
          <label className="flex-1">
            <span className="sr-only">Search resources</span>
            <input
              className="h-12 w-full rounded-xl border border-white/15 bg-white/10 px-4 text-sm text-white outline-none placeholder:text-slate-400 focus:border-sky-300 focus:ring-4 focus:ring-sky-300/10"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search rooms, labs, equipment…"
              value={search}
            />
          </label>
          <label>
            <span className="sr-only">Filter by type</span>
            <select
              className="h-12 w-full rounded-xl border border-white/15 bg-slate-900 px-4 text-sm text-white outline-none focus:border-sky-300 sm:min-w-40"
              onChange={(event) =>
                setType(event.target.value as (typeof types)[number])
              }
              value={type}
            >
              {types.map((item) => (
                <option key={item} value={item}>
                  {typeLabel[item]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="mt-9">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-500">
              {filteredResources.length} available resource
              {filteredResources.length === 1 ? '' : 's'}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-950">
              Explore campus
            </h2>
          </div>
        </div>

        {error ? (
          <div
            className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"
            role="alert"
          >
            <p className="font-semibold">{error.message}</p>
            <button
              className="mt-3 font-semibold underline underline-offset-2"
              onClick={() => void refetch().catch(() => undefined)}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : filteredResources.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredResources.map((resource) => (
              <ResourceCard key={resource._id} resource={resource} />
            ))}
          </div>
        ) : (
          <EmptyState
            message={
              resources.length
                ? 'Try another search or category to find a resource.'
                : 'No active resources are listed right now. Check back soon.'
            }
            title={resources.length ? 'No matching spaces' : 'No spaces yet'}
          />
        )}
      </section>
    </div>
  );
};
