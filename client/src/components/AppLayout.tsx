import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive
      ? 'bg-sky-50 text-sky-800'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
  }`;

export const AppLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-4 py-3 sm:px-6">
          <NavLink className="flex items-center gap-3" to="/resources">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-700 text-sm font-black text-white shadow-sm shadow-sky-900/20">
              SS
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight text-slate-950">
                SlotSync
              </span>
              <span className="hidden text-[11px] text-slate-500 sm:block">
                Campus spaces, in sync
              </span>
            </span>
          </NavLink>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 md:flex"
          >
            <NavLink className={linkClass} to="/resources">
              Find a space
            </NavLink>
            <NavLink className={linkClass} to="/my-bookings">
              My bookings
            </NavLink>
            <NavLink className={linkClass} to="/my-waitlist">
              Waitlist
            </NavLink>
            {user?.role === 'admin' && (
              <NavLink className={linkClass} to="/admin/resources">
                Admin
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="max-w-36 truncate text-sm font-semibold text-slate-800">
                {user?.name}
              </p>
              <p className="text-xs capitalize text-slate-500">{user?.role}</p>
            </div>
            <button
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              onClick={handleLogout}
              type="button"
            >
              Sign out
            </button>
          </div>
        </div>
        <nav
          aria-label="Mobile navigation"
          className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2 md:hidden"
        >
          <NavLink className={linkClass} to="/resources">
            Spaces
          </NavLink>
          <NavLink className={linkClass} to="/my-bookings">
            Bookings
          </NavLink>
          <NavLink className={linkClass} to="/my-waitlist">
            Waitlist
          </NavLink>
          {user?.role === 'admin' && (
            <NavLink className={linkClass} to="/admin/resources">
              Admin
            </NavLink>
          )}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 text-xs text-slate-500 sm:px-6">
          <span>SlotSync · Shared spaces, fairly booked.</span>
          <span>All times shown in your local timezone</span>
        </div>
      </footer>
    </div>
  );
};
