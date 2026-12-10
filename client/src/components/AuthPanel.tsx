import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

export const AuthPanel = ({
  title,
  subtitle,
  children,
  prompt,
  linkText,
  linkTo,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  prompt: string;
  linkText: string;
  linkTo: string;
}) => (
  <main className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_0.95fr]">
    <section className="relative hidden overflow-hidden bg-slate-950 px-12 py-14 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute -right-36 -top-32 h-[32rem] w-[32rem] rounded-full border border-white/10" />
      <div className="absolute -right-20 -top-16 h-[24rem] w-[24rem] rounded-full border border-white/10" />
      <Link className="relative flex items-center gap-3" to="/">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-500 font-black">
          SS
        </span>
        <span className="text-lg font-bold">SlotSync</span>
      </Link>
      <div className="relative max-w-xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-300/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-sky-200">
          Campus, coordinated
        </span>
        <h1 className="mt-6 text-5xl font-semibold leading-[1.08] tracking-tight">
          The right space.
          <br />
          The right time.
          <br />
          <span className="text-sky-300">No guesswork.</span>
        </h1>
        <p className="mt-6 max-w-md text-base leading-7 text-slate-300">
          Book labs, meeting rooms, and campus equipment with live availability
          and a fair waitlist when plans change.
        </p>
      </div>
      <p className="relative text-xs text-slate-500">
        Built for focused work and better shared spaces.
      </p>
    </section>

    <section className="flex items-center justify-center px-5 py-12 sm:px-10">
      <div className="w-full max-w-md">
        <Link className="mb-12 inline-flex items-center gap-2 lg:hidden" to="/">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-700 font-black text-white">
            SS
          </span>
          <span className="text-lg font-bold text-slate-950">SlotSync</span>
        </Link>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-sky-700">
          Welcome to SlotSync
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">{subtitle}</p>
        <div className="mt-8">{children}</div>
        <p className="mt-7 text-center text-sm text-slate-500">
          {prompt}{' '}
          <Link
            className="font-semibold text-sky-700 hover:text-sky-900"
            to={linkTo}
          >
            {linkText}
          </Link>
        </p>
      </div>
    </section>
  </main>
);
