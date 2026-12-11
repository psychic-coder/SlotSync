import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import type { Resource, ResourceInput, ResourceType } from '../types';
import { EmptyState } from '../components/EmptyState';
import { InlineSpinner, PageLoading } from '../components/Loading';
import { Modal } from '../components/Modal';
import { useToast } from '../context/useToast';
import { useResources } from '../hooks/useResources';

const resourceFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100),
    type: z.enum(['ROOM', 'LAB', 'EQUIPMENT']),
    capacity: z.number().int().min(1, 'Capacity must be at least 1'),
    openHour: z.number().int().min(0).max(23),
    closeHour: z.number().int().min(1).max(24),
    maxDurationMins: z
      .number()
      .int()
      .min(15)
      .max(480)
      .multipleOf(15, 'Duration must be a multiple of 15 minutes'),
  })
  .superRefine((resource, context) => {
    if (resource.closeHour <= resource.openHour) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['closeHour'],
        message: 'Closing time must be after opening time',
      });
    }
  });

const emptyResource: ResourceInput = {
  name: '',
  type: 'ROOM',
  capacity: 1,
  openHour: 8,
  closeHour: 20,
  maxDurationMins: 120,
};

const resourceTypeLabels: Record<ResourceType, string> = {
  ROOM: 'Meeting room',
  LAB: 'Lab',
  EQUIPMENT: 'Equipment',
};

const inputClass =
  'mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-100';

export const AdminResourcesPage = () => {
  const {
    data: resources,
    loading,
    error,
    refetch,
    create,
    update,
    deactivate,
  } = useResources();
  const { notify } = useToast();
  const [formResource, setFormResource] = useState<Resource | null | undefined>(
    undefined,
  );
  const [formValues, setFormValues] = useState<ResourceInput>(emptyResource);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState<Resource | null>(null);
  const [deactivateLoading, setDeactivateLoading] = useState(false);

  const openCreate = () => {
    setFormResource(null);
    setFormValues(emptyResource);
    setFieldErrors({});
    setFormError('');
  };

  const openEdit = (resource: Resource) => {
    setFormResource(resource);
    setFormValues({
      name: resource.name,
      type: resource.type,
      capacity: resource.capacity,
      openHour: resource.openHour,
      closeHour: resource.closeHour,
      maxDurationMins: resource.maxDurationMins,
    });
    setFieldErrors({});
    setFormError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldErrors({});
    setFormError('');
    const parsed = resourceFormSchema.safeParse(formValues);
    if (!parsed.success) {
      setFieldErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [
            String(issue.path[0]),
            issue.message,
          ]),
        ),
      );
      return;
    }

    setSaving(true);
    try {
      if (formResource) {
        await update(formResource._id, parsed.data);
        notify('Resource details updated.');
      } else {
        await create(parsed.data);
        notify('Resource created.');
      }
      setFormResource(undefined);
    } catch (requestError) {
      setFormError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to save this resource',
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDeactivate = async () => {
    if (!deactivating) return;
    setDeactivateLoading(true);
    try {
      await deactivate(deactivating._id);
      notify(`${deactivating.name} has been deactivated.`);
      setDeactivating(null);
    } catch (requestError) {
      notify(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to deactivate this resource',
        'error',
      );
    } finally {
      setDeactivateLoading(false);
    }
  };

  if (loading) return <PageLoading label="Loading resource administration" />;

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">
            Campus operations
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
            Manage resources
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Keep campus spaces, hours, and booking limits up to date.
          </p>
        </div>
        <button
          className="rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
          onClick={openCreate}
          type="button"
        >
          + Add resource
        </button>
      </div>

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
        {resources.length ? (
          resources.map((resource) => (
            <article
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              key={resource._id}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-slate-950">
                    {resource.name}
                  </h2>
                  <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-sky-800">
                    {resourceTypeLabels[resource.type]}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${
                      resource.isActive
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {resource.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  Capacity {resource.capacity} · {resource.openHour}:00–
                  {resource.closeHour}:00 UTC · Max {resource.maxDurationMins}{' '}
                  min
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={() => openEdit(resource)}
                  type="button"
                >
                  Edit
                </button>
                {resource.isActive && (
                  <button
                    className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                    onClick={() => setDeactivating(resource)}
                    type="button"
                  >
                    Deactivate
                  </button>
                )}
              </div>
            </article>
          ))
        ) : (
          <EmptyState
            action={
              <button
                className="font-semibold text-sky-700"
                onClick={openCreate}
                type="button"
              >
                Add your first resource
              </button>
            }
            message="Create the first space or equipment listing for campus."
            title="No resources yet"
          />
        )}
      </section>

      {formResource !== undefined && (
        <Modal
          onClose={() => {
            if (!saving) setFormResource(undefined);
          }}
          title={formResource ? 'Edit resource' : 'Add a resource'}
        >
          <form className="space-y-4" noValidate onSubmit={submit}>
            {formError && (
              <div
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                role="alert"
              >
                {formError}
              </div>
            )}
            <label className="block text-sm font-semibold text-slate-800">
              Resource name
              <input
                className={inputClass}
                maxLength={100}
                onChange={(event) =>
                  setFormValues((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                value={formValues.name}
              />
              {fieldErrors.name && (
                <span className="mt-1 block text-xs text-rose-700">
                  {fieldErrors.name}
                </span>
              )}
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-800">
                Type
                <select
                  className={`${inputClass} h-[42px]`}
                  onChange={(event) =>
                    setFormValues((current) => ({
                      ...current,
                      type: event.target.value as ResourceType,
                    }))
                  }
                  value={formValues.type}
                >
                  {Object.entries(resourceTypeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-slate-800">
                Capacity
                <input
                  className={inputClass}
                  min={1}
                  onChange={(event) =>
                    setFormValues((current) => ({
                      ...current,
                      capacity: Number(event.target.value),
                    }))
                  }
                  type="number"
                  value={formValues.capacity}
                />
                {fieldErrors.capacity && (
                  <span className="mt-1 block text-xs text-rose-700">
                    {fieldErrors.capacity}
                  </span>
                )}
              </label>
              <label className="block text-sm font-semibold text-slate-800">
                Opens (UTC hour)
                <input
                  className={inputClass}
                  max={23}
                  min={0}
                  onChange={(event) =>
                    setFormValues((current) => ({
                      ...current,
                      openHour: Number(event.target.value),
                    }))
                  }
                  type="number"
                  value={formValues.openHour}
                />
                {fieldErrors.openHour && (
                  <span className="mt-1 block text-xs text-rose-700">
                    {fieldErrors.openHour}
                  </span>
                )}
              </label>
              <label className="block text-sm font-semibold text-slate-800">
                Closes (UTC hour)
                <input
                  className={inputClass}
                  max={24}
                  min={1}
                  onChange={(event) =>
                    setFormValues((current) => ({
                      ...current,
                      closeHour: Number(event.target.value),
                    }))
                  }
                  type="number"
                  value={formValues.closeHour}
                />
                {fieldErrors.closeHour && (
                  <span className="mt-1 block text-xs text-rose-700">
                    {fieldErrors.closeHour}
                  </span>
                )}
              </label>
              <label className="block text-sm font-semibold text-slate-800 sm:col-span-2">
                Maximum booking duration (minutes)
                <input
                  className={inputClass}
                  max={480}
                  min={15}
                  onChange={(event) =>
                    setFormValues((current) => ({
                      ...current,
                      maxDurationMins: Number(event.target.value),
                    }))
                  }
                  step={15}
                  type="number"
                  value={formValues.maxDurationMins}
                />
                {fieldErrors.maxDurationMins && (
                  <span className="mt-1 block text-xs text-rose-700">
                    {fieldErrors.maxDurationMins}
                  </span>
                )}
              </label>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                disabled={saving}
                onClick={() => setFormResource(undefined)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="flex items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
                disabled={saving}
                type="submit"
              >
                {saving && <InlineSpinner />}
                {saving
                  ? 'Saving…'
                  : formResource
                    ? 'Save changes'
                    : 'Create resource'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deactivating && (
        <Modal
          onClose={() => {
            if (!deactivateLoading) setDeactivating(null);
          }}
          title="Deactivate this resource?"
        >
          <p className="text-sm leading-6 text-slate-600">
            <strong className="text-slate-900">{deactivating.name}</strong> will
            no longer be shown to members or accept new bookings. Existing
            bookings remain in the system.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={() => setDeactivating(null)}
              type="button"
            >
              Keep active
            </button>
            <button
              className="flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              disabled={deactivateLoading}
              onClick={() => void confirmDeactivate()}
              type="button"
            >
              {deactivateLoading && <InlineSpinner />}
              {deactivateLoading ? 'Deactivating…' : 'Deactivate resource'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};
