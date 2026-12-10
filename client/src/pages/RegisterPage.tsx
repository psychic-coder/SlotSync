import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthPanel } from '../components/AuthPanel';
import { InlineSpinner } from '../components/Loading';
import { useAuth } from '../context/useAuth';
import { registerFormSchema } from '../validators/auth.schema';

const inputClass =
  'mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:ring-4 focus:ring-sky-100';

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldErrors({});
    setFormError('');
    const parsed = registerFormSchema.safeParse(values);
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

    setLoading(true);
    try {
      await register(parsed.data);
      navigate('/resources', { replace: true });
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Unable to create your account',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPanel
      linkText="Sign in"
      linkTo="/login"
      prompt="Already have an account?"
      subtitle="Your next study room or equipment booking is a few clicks away."
      title="Create an account"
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
          Full name
          <input
            autoComplete="name"
            className={inputClass}
            onChange={(event) =>
              setValues((current) => ({ ...current, name: event.target.value }))
            }
            placeholder="Taylor Member"
            value={values.name}
          />
          {fieldErrors.name && (
            <span className="mt-1 block text-xs font-medium text-rose-700">
              {fieldErrors.name}
            </span>
          )}
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          Email address
          <input
            autoComplete="email"
            className={inputClass}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                email: event.target.value,
              }))
            }
            placeholder="you@campus.edu"
            type="email"
            value={values.email}
          />
          {fieldErrors.email && (
            <span className="mt-1 block text-xs font-medium text-rose-700">
              {fieldErrors.email}
            </span>
          )}
        </label>
        <label className="block text-sm font-semibold text-slate-800">
          Password
          <input
            autoComplete="new-password"
            className={inputClass}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                password: event.target.value,
              }))
            }
            placeholder="At least 8 characters, including a number"
            type="password"
            value={values.password}
          />
          {fieldErrors.password && (
            <span className="mt-1 block text-xs font-medium text-rose-700">
              {fieldErrors.password}
            </span>
          )}
        </label>
        <button
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={loading}
          type="submit"
        >
          {loading && <InlineSpinner />}
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthPanel>
  );
};
