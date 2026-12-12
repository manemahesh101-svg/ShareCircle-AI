import { NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Compass,
  Inbox,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  PackagePlus,
  Send,
  Sparkles,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

const SIDEBAR_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/marketplace', label: 'Marketplace', icon: Compass },
  { to: '/smart-match', label: 'Find Matches', icon: Sparkles },
  { to: '/add-item', label: 'Add Item', icon: PackagePlus },
  { to: '/my-listings', label: 'My Listings', icon: Package },
  { to: '/received-requests', label: 'Received Requests', icon: Inbox },
  { to: '/sent-requests', label: 'Sent Requests', icon: Send },
  { to: '/my-borrowings', label: 'Transactions & Returns', icon: ArrowLeftRight },
  { to: '/profile', label: 'Profile', icon: UserCircle },
];

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onClose?.();
    navigate('/login');
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-5 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-sky-50 p-3.5">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Your Neighborhood
          </p>
          <div className="mt-1.5 flex items-center gap-2 text-[15px] font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-indigo-600 shrink-0" />
            <span className="truncate">
              {user ? `${user.area}, ${user.city}` : 'Bengaluru'}
            </span>
          </div>
        </div>

        <nav className="space-y-1.5">
          {SIDEBAR_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 bg-white">
        <div className="sticky top-[68px] h-[calc(100vh-68px)] overflow-y-auto">{navContent}</div>
      </aside>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-[68px] items-center justify-between border-b border-slate-200 px-4">
              <span className="text-lg font-bold text-slate-900">
                ShareCircle <span className="text-indigo-600">AI</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent}</div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
