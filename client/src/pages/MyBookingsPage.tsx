import { useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { InlineSpinner, PageLoading } from '../components/Loading';
import { Modal } from '../components/Modal';
import { useToast } from '../context/useToast';
import { useBookings } from '../hooks/useBookings';
import { useResources } from '../hooks/useResources';
import type { Booking } from '../types';
import { formatLocalDateTime } from '../utils/date';

type BookingTab = 'UPCOMING' | 'PAST' | 'CANCELLED';

const tabs: Array<{ value: BookingTab; label: string }> = [
  { value: 'UPCOMING', label: 'Upcoming' },
  { value: 'PAST', label: 'Past' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export const MyBookingsPage = () => {
  const { data: bookings, loading, error, refetch, cancel } = useBookings();
  const { data: resources } = useResources();
  const { notify } = useToast();
  const [activeTab, setActiveTab] = useState<BookingTab>('UPCOMING');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const resourceNames = useMemo(
    () => new Map(resources.map((resource) => [resource._id, resource.name])),
    [resources],
  );
  const visibleBookings = useMemo(() => {
    const now = Date.now();
    return bookings
      .filter((booking) => {
        if (activeTab === 'CANCELLED') return booking.status === 'CANCELLED';
        if (booking.status !== 'CONFIRMED') return false;
        const isUpcoming = new Date(booking.start).getTime() > now;
        return activeTab === 'UPCOMING' ? isUpcoming : !isUpcoming;
      })
      .sort((first, second) =>
        activeTab === 'PAST'
          ? second.start.localeCompare(first.start)
          : first.start.localeCompare(second.start),
      );
  }, [activeTab, bookings]);

  const confirmCancellation = async () => {
    if (!selectedBooking) return;
    setCancelling(true);
    try {
      const result = await cancel(selectedBooking._id);
      notify(
        result.promoted
          ? 'Booking cancelled. The earliest eligible waitlisted member was promoted.'
          : 'Your booking was cancelled.',
      );
      setSelectedBooking(null);
    } catch (requestError) {
      notify(
        requestError instanceof Error
          ? requestError.message
          : 'Could not cancel this booking',
        'error',
      );
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <PageLoading label="Loading your bookings" />;

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">
            Your schedule
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
            My bookings
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Keep track of upcoming spaces and past reservations.
          </p>
        </div>
        <button
          className="self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:self-auto"
          onClick={() => void refetch().catch(() => undefined)}
          type="button"
        >
          Refresh
        </button>
      </div>

      <div className="mt-7 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 sm:w-fit">
        {tabs.map((tab) => (
          <button
            aria-pressed={activeTab === tab.value}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === tab.value
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          role="alert"
        >
          {error.message}
        </div>
      )}

      <section className="mt-5 space-y-3">
        {visibleBookings.length ? (
          visibleBookings.map((booking) => (
            <article
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              key={booking._id}
            >
              <div className="flex items-start gap-4">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-800">
                  <span className="text-lg" aria-hidden="true">
                    ◷
                  </span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-slate-950">
                      {resourceNames.get(booking.resourceId) ??
                        'Campus resource'}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${
                        booking.status === 'CANCELLED'
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {booking.status === 'CANCELLED'
                        ? 'Cancelled'
                        : activeTab === 'PAST'
                          ? 'Completed'
                          : 'Confirmed'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {formatLocalDateTime(booking.start)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Ends {formatLocalDateTime(booking.end)}
                  </p>
                </div>
              </div>
              {booking.status === 'CONFIRMED' &&
                new Date(booking.start).getTime() > Date.now() && (
                  <button
                    className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                    onClick={() => setSelectedBooking(booking)}
                    type="button"
                  >
                    Cancel booking
                  </button>
                )}
            </article>
          ))
        ) : (
          <EmptyState
            message={
              activeTab === 'UPCOMING'
                ? 'When you reserve a room, lab, or piece of equipment, it will appear here.'
                : activeTab === 'PAST'
                  ? 'Completed bookings will appear here.'
                  : 'You have no cancelled bookings.'
            }
            title={`No ${activeTab.toLowerCase()} bookings`}
          />
        )}
      </section>

      {selectedBooking && (
        <Modal
          onClose={() => setSelectedBooking(null)}
          title="Cancel this booking?"
        >
          <p className="text-sm leading-6 text-slate-600">
            Cancel{' '}
            <strong className="text-slate-900">
              {resourceNames.get(selectedBooking.resourceId) ?? 'this resource'}
            </strong>{' '}
            on {formatLocalDateTime(selectedBooking.start)}? If someone is
            eligible on the waitlist, they will be promoted automatically.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={() => setSelectedBooking(null)}
              type="button"
            >
              Keep booking
            </button>
            <button
              className="flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              disabled={cancelling}
              onClick={() => void confirmCancellation()}
              type="button"
            >
              {cancelling && <InlineSpinner />}
              {cancelling ? 'Cancelling…' : 'Confirm cancellation'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};
