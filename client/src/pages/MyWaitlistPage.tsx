import { useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { InlineSpinner, PageLoading } from '../components/Loading';
import { Modal } from '../components/Modal';
import { useToast } from '../context/useToast';
import { useResources } from '../hooks/useResources';
import { useWaitlist } from '../hooks/useWaitlist';
import type { WaitlistEntry } from '../types';
import { formatLocalDateTime } from '../utils/date';

export const MyWaitlistPage = () => {
  const { data: entries, loading, error, refetch, leave } = useWaitlist();
  const { data: resources } = useResources();
  const { notify } = useToast();
  const [selectedEntry, setSelectedEntry] = useState<WaitlistEntry | null>(
    null,
  );
  const [leaving, setLeaving] = useState(false);
  const resourceNames = useMemo(
    () => new Map(resources.map((resource) => [resource._id, resource.name])),
    [resources],
  );

  const confirmLeave = async () => {
    if (!selectedEntry) return;
    setLeaving(true);
    try {
      await leave(selectedEntry._id);
      notify('You have left the waitlist.');
      setSelectedEntry(null);
    } catch (requestError) {
      notify(
        requestError instanceof Error
          ? requestError.message
          : 'Could not leave the waitlist',
        'error',
      );
    } finally {
      setLeaving(false);
    }
  };

  if (loading) return <PageLoading label="Loading your waitlist" />;

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">
        Your place in line
      </p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
        My waitlist
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        If an eligible time opens up, SlotSync promotes the earliest member
        automatically.
      </p>

      {error && (
        <div
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          role="alert"
        >
          <p>{error.message}</p>
          <button
            className="mt-2 font-semibold underline"
            onClick={() => void refetch().catch(() => undefined)}
            type="button"
          >
            Try again
          </button>
        </div>
      )}

      <section className="mt-7 space-y-3">
        {entries.length ? (
          entries.map((entry) => (
            <article
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              key={entry._id}
            >
              <div className="flex items-start gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-50 text-sm font-bold text-violet-800">
                  ...
                </span>
                <div>
                  <h2 className="font-semibold text-slate-950">
                    {resourceNames.get(entry.resourceId) ?? 'Campus resource'}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {formatLocalDateTime(entry.start)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Ends {formatLocalDateTime(entry.end)}
                  </p>
                </div>
              </div>
              <button
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => setSelectedEntry(entry)}
                type="button"
              >
                Leave waitlist
              </button>
            </article>
          ))
        ) : (
          <EmptyState
            message="If a slot is already occupied, you can join its waitlist from the availability page."
            title="You are not on any waitlists"
          />
        )}
      </section>

      {selectedEntry && (
        <Modal
          onClose={() => setSelectedEntry(null)}
          title="Leave this waitlist?"
        >
          <p className="text-sm leading-6 text-slate-600">
            You will no longer be considered for{' '}
            {resourceNames.get(selectedEntry.resourceId) ?? 'this resource'} at{' '}
            {formatLocalDateTime(selectedEntry.start)}.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={() => setSelectedEntry(null)}
              type="button"
            >
              Stay on waitlist
            </button>
            <button
              className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
              disabled={leaving}
              onClick={() => void confirmLeave()}
              type="button"
            >
              {leaving && <InlineSpinner />}
              {leaving ? 'Leaving…' : 'Confirm'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};
