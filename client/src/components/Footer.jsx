import { Link } from 'react-router-dom';
import { CircleDot } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-sm">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <CircleDot className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-slate-900">
                ShareCircle <span className="text-indigo-600">AI</span>
              </span>
            </Link>
            <p className="mt-2.5 text-sm text-slate-500">
              Borrow smarter, waste less, and build trusted connections right inside your neighborhood.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 text-sm font-medium text-slate-600">
            <Link to="/marketplace" className="hover:text-indigo-600 transition-colors">
              Marketplace
            </Link>
            <Link to="/smart-match" className="hover:text-indigo-600 transition-colors">
              Find Matches
            </Link>
            <Link to="/dashboard" className="hover:text-indigo-600 transition-colors">
              Dashboard
            </Link>
            <Link to="/login" className="hover:text-indigo-600 transition-colors">
              Log In
            </Link>
            <Link to="/register" className="hover:text-indigo-600 transition-colors">
              Register
            </Link>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>&copy; {CURRENT_YEAR} ShareCircle AI. Intelligent Neighborhood Sharing.</p>
          <p>Built for local communities.</p>
        </div>
      </div>
    </footer>
  );
}
