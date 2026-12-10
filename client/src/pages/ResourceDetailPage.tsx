import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { EmptyState } from '../components/EmptyState';
import { InlineSpinner, PageLoading } from '../components/Loading';
import { Modal } from '../components/Modal';
import { useToast } from '../context/useToast';
import { useAvailability } from '../hooks/useAvailability';
import { useBookings } from '../hooks/useBookings';
import { useResources } from '../hooks/useResources';
import { useWaitlist } from '../hooks/useWaitlist';
import {
  formatLocalDate,
  formatLocalTime,
  localDateValue,
} from '../utils/date';

const slotLengthMs = 15 * 60 * 1000;

interface TimelineSlot {
  start: Date;
  end: Date;
  busy: boolean;
  isMine: boolean;
  inPast: boolean;
}

const buildTimeline = (
  start: string,
  end: string,
  bookings: Array<{ start: string; end: string; isMine: boolean }>,
): TimelineSlot[] => {
  const windowStart = new Date(start).getTime();
  const windowEnd = new Date(end).getTime();
  const slots: TimelineSlot[] = [];

  for (
    let slotStart = windowStart;
    slotStart < windowEnd;
    slotStart += slotLengthMs
  ) {
    const slotEnd = Math.min(slotStart + slotLengthMs, windowEnd);
    const booking = bookings.find(
      (item) =>
        new Date(item.start).getTime() < slotEnd &&
        new Date(item.end).getTime() > slotStart,
    );
    slots.push({
      start: new Date(slotStart),
      end: new Date(slotEnd),
      busy: Boolean(booking),
      isMine: booking?.isMine ?? false,
      inPast: slotStart <= Date.now(),
    });
  }

  return slots;
};

export const ResourceDetailPage = () => {
  const { id = '' } = useParams();
  const {
    data: resources,
    loading: resourcesLoading,
    error: resourcesError,
    refetch: refetchResources,
  } = useResources();
  const resource = resources.find((item) => item._id === id);
  const [date, setDate] = useState(() => localDateValue(new Date()));
  const [selectionStart, setSelectionStart] = useState<Date | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<Date | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const {
    data: availability,
    loading,
    error,
    refetch,
  } = useAvailability(id, date);
  const { create, error: bookingsError } = useBookings();
  const waitlist = useWaitlist();
  const { notify } = useToast();

  const slots = useMemo(
    () =>
      availability
        ? buildTimeline(
            availability.operatingWindow.start,
            availability.operatingWindow.end,
            availability.bookings,
          )
        : [],
    [availability],
  );

  const selectedIsFree = useMemo(() => {
    if (!selectionStart || !selectionEnd) return false;
    return slots
      .filter(
        (slot) =>
          slot.start.getTime() < selectionEnd.getTime() &&
          slot.end.getTime() > selectionStart.getTime(),
      )
      .every((slot) => !slot.busy && !slot.inPast);
  }, [selectionEnd, selectionStart, slots]);

  const selectSlot = (slot: TimelineSlot) => {
    if (!selectionStart || selectionEnd) {
      setSelectionStart(slot.start);
      setSelectionEnd(null);
      return;
    }

    if (slot.start.getTime() < selectionStart.getTime()) {
      setSelectionEnd(new Date(selectionStart.getTime() + slotLengthMs));
      setSelectionStart(slot.start);
      return;
    }

    setSelectionEnd(slot.end);
  };

  const resetSelection = () => {
    setSelectionStart(null);
    setSelectionEnd(null);
  };

  const handleBook = async () => {
    if (!resource || !selectionStart || !selectionEnd || !selectedIsFree)
      return;
    setBookingLoading(true);
    try {
      await create({
        resourceId: resource._id,
        start: selectionStart.toISOString(),
        end: selectionEnd.toISOString(),
      });
      notify(`${resource.name} is booked for your selected time.`);
      resetSelection();
      await refetch();
    } catch (requestError) {
      if (
        requestError instanceof ApiError &&
        requestError.code === 'BOOKING_CONFLICT'
      ) {
        setConflictOpen(true);
      } else {
        notify(
          requestError instanceof Error
            ? requestError.message
            : 'Could not create this booking',
          'error',
        );
      }
    } finally {
      setBookingLoading(false);
    }
  };

  const handleJoinWaitlist = async () => {
    if (!resource || !selectionStart || !selectionEnd) return;
    try {
      await waitlist.join({
        resourceId: resource._id,
        start: selectionStart.toISOString(),
        end: selectionEnd.toISOString(),
      });
      notify('You have joined the waitlist for this time.');
      setConflictOpen(false);
      resetSelection();
    } catch (requestError) {
      notify(
        requestError instanceof Error
          ? requestError.message
          : 'Could not join the waitlist',
        'error',
      );
    }
  };

  if (resourcesLoading) return <PageLoading label="Loading resource details" />;
  if (resourcesError) {
    return (
      <div
        className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"
        role="alert"
      >
        <p className="font-semibold">{resourcesError.message}</p>
        <button
          className="mt-3 font-semibold underline underline-offset-2"
          onClick={() => void refetchResources().catch(() => undefined)}
          type="button"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!resource) {
    return (
      <EmptyState
        action={
          <Link className="font-semibold text-sky-700" to="/resources">
            Browse all resources
          </Link>
        }
        message="This resource may have been removed or is no longer available."
        title="Resource not found"
      />
    );
  }

  return (
    <div>
      <Link
        className="text-sm font-semibold text-slate-500 hover:text-sky-700"
        to="/resources"
      >
        ← All resources
      </Link>
      <section className="mt-4 flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:p-7">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-sky-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-sky-800">
              {resource.type}
            </span>
            <span className="text-xs text-slate-500">
              Capacity {resource.capacity}
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {resource.name}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Operating hours {resource.openHour}:00–{resource.closeHour}:00 UTC
            {' · '}Maximum booking {resource.maxDurationMins} minutes
          </p>
        </div>
        <label className="text-sm font-semibold text-slate-700">
          Select a day
          <input
            className="mt-1.5 block rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-100"
            min={localDateValue(new Date())}
            onChange={(event) => {
              setDate(event.target.value);
              resetSelection();
            }}
            type="date"
            value={date}
          />
        </label>
      </section>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">
                Live availability
              </p>
              <h2 className="mt-1 text-xl font-semibold text-slate-950">
                {formatLocalDate(`${date}T12:00:00`)}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Select a start time, then an end time. Each row is 15 minutes.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-600">
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Free
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-sky-700" /> Your
                booking
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-slate-400" /> Busy
              </span>
            </div>
          </div>

          {loading ? (
            <div className="mt-6 space-y-2" aria-label="Loading availability">
              {Array.from({ length: 8 }, (_, index) => (
                <div
                  className="h-9 animate-pulse rounded-lg bg-slate-100"
                  key={index}
                />
              ))}
            </div>
          ) : error ? (
            <div
              className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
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
          ) : (
            <div className="mt-6 max-h-[34rem] space-y-1 overflow-y-auto pr-1">
              {slots.map((slot) => {
                const inSelection =
                  selectionStart !== null &&
                  slot.start.getTime() >= selectionStart.getTime() &&
                  slot.start.getTime() <
                    (selectionEnd?.getTime() ??
                      selectionStart.getTime() + slotLengthMs);
                const className = slot.busy
                  ? slot.isMine
                    ? 'border-sky-200 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-slate-100 text-slate-500'
                  : slot.inPast
                    ? 'border-transparent bg-slate-50 text-slate-300'
                    : inSelection
                      ? 'border-violet-300 bg-violet-50 text-violet-900'
                      : 'border-transparent bg-emerald-50/70 text-emerald-900 hover:border-emerald-200 hover:bg-emerald-50';
                return (
                  <button
                    aria-label={`${formatLocalTime(slot.start)} to ${formatLocalTime(slot.end)}, ${
                      slot.busy
                        ? slot.isMine
                          ? 'your booking'
                          : 'unavailable'
                        : slot.inPast
                          ? 'in the past'
                          : 'available'
                    }`}
                    className={`grid w-full grid-cols-[5.5rem_1fr_auto] items-center gap-3 rounded-lg border px-3 py-2 text-left text-xs transition sm:text-sm ${className}`}
                    disabled={slot.busy || slot.inPast || loading}
                    key={slot.start.toISOString()}
                    onClick={() => selectSlot(slot)}
                    type="button"
                  >
                    <span className="font-semibold tabular-nums">
                      {formatLocalTime(slot.start)}
                    </span>
                    <span className="h-px bg-current opacity-10" />
                    <span className="min-w-20 text-right font-medium">
                      {slot.busy
                        ? slot.isMine
                          ? 'Your booking'
                          : 'Unavailable'
                        : slot.inPast
                          ? 'Past'
                          : inSelection
                            ? 'Selected'
                            : 'Available'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">
            Your selection
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-950">
            Review your time
          </h2>
          {selectionStart ? (
            <>
              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">Starts</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {formatLocalDate(selectionStart)}
                </p>
                <p className="text-sm text-slate-700">
                  {formatLocalTime(selectionStart)}
                </p>
                <p className="mt-3 text-xs font-medium text-slate-500">Ends</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {selectionEnd
                    ? `${formatLocalDate(selectionEnd)} · ${formatLocalTime(selectionEnd)}`
                    : 'Select an end time'}
                </p>
              </div>
              {selectionEnd &&
                (selectionEnd.getTime() - selectionStart.getTime()) / 60_000 >
                  resource.maxDurationMins && (
                  <p className="mt-3 text-xs text-rose-700">
                    This resource allows bookings up to{' '}
                    {resource.maxDurationMins} minutes.
                  </p>
                )}
              {selectionEnd && !selectedIsFree && (
                <p className="mt-3 text-xs text-rose-700">
                  The selected range includes a past or unavailable interval.
                </p>
              )}
              <div className="mt-5 grid gap-2">
                <button
                  className="flex items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={
                    !selectionEnd ||
                    !selectedIsFree ||
                    (selectionEnd.getTime() - selectionStart.getTime()) /
                      60_000 >
                      resource.maxDurationMins ||
                    bookingLoading
                  }
                  onClick={() => void handleBook()}
                  type="button"
                >
                  {bookingLoading && <InlineSpinner />}
                  {bookingLoading ? 'Booking…' : 'Confirm booking'}
                </button>
                <button
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={resetSelection}
                  type="button"
                >
                  Clear selection
                </button>
              </div>
            </>
          ) : (
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              Choose any available row to set a start time, then choose an end
              time to create your booking.
            </p>
          )}
          <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
            Slot times are shown in your local timezone. Booking times are sent
            to the server as UTC.
          </p>
          {bookingsError && (
            <p className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">
              Booking history could not be refreshed: {bookingsError.message}
            </p>
          )}
        </aside>
      </div>

      {conflictOpen && (
        <Modal
          onClose={() => setConflictOpen(false)}
          title="That time was just booked"
        >
          {waitlist.error && (
            <p
              className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800"
              role="alert"
            >
              {waitlist.error.message}
            </p>
          )}
          <p className="text-sm leading-6 text-slate-600">
            Another member secured this time while you were booking. Join the
            waitlist and SlotSync will promote the earliest eligible member if
            the slot becomes free.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={() => setConflictOpen(false)}
              type="button"
            >
              Not now
            </button>
            <button
              className="flex items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
              disabled={waitlist.loading}
              onClick={() => void handleJoinWaitlist()}
              type="button"
            >
              {waitlist.loading && <InlineSpinner />}
              Join waitlist
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};
