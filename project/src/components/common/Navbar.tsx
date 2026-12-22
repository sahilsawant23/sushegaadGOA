import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, User, Heart, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import WeatherWidget from './WeatherWidget';
import ThemeToggle from './ThemeToggle';
import CurrencySelector from './CurrencySelector';
import EmergencySOSModal from './EmergencySOSModal';

const Navbar: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showSOS, setShowSOS] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { state, signOut } = useAuth();
  const { t, i18n } = useTranslation();

  const navItems = [
    { name: t('nav.home'), path: '/' },
    { name: 'Discover Local', path: '/discover' },
    { name: 'Homestays', path: '/homestays' },
    { name: t('nav.guides'), path: '/guides' },
    { name: 'Experiences', path: '/experiences' },
    { name: t('nav.marketplace'), path: '/marketplace' },
    { name: t('nav.destinations'), path: '/destinations' },
    { name: t('nav.rentals'), path: '/rentals' }
  ];

  const isActive = (path: string) => location.pathname === path;

  const handleLogout = async () => {
    await signOut();
    setIsMenuOpen(false);
    navigate('/');
  };

  return (
    <nav className="clean-header shadow-sm relative z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 sm:h-18">
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2.5">
              <img src="/logo.png" alt="Sushegaad GOA" className="h-11 sm:h-12 w-auto object-contain" />
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden xl:flex items-center space-x-1">
            <WeatherWidget compact={true} />
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${isActive(item.path)
                  ? 'text-blue-600 bg-blue-50 dark:bg-slate-800 dark:text-blue-400 font-semibold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
              >
                {item.name}
              </Link>
            ))}
          </div>

          {/* User Section & Toggles */}
          <div className="hidden md:flex items-center space-x-3">
            <div className="flex items-center space-x-2 border-r pr-3 border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <select
                  aria-label="Select display language"
                  value={i18n.language?.split('-')[0] || 'en'}
                  onChange={(e) => i18n.changeLanguage(e.target.value)}
                  className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer dark:bg-slate-900"
                >
                  <option value="en">EN</option>
                  <option value="kok">कोंकणी</option>
                  <option value="mr">मराठी</option>
                  <option value="hi">हिन्दी</option>
                </select>
              </div>
              <CurrencySelector />
              <ThemeToggle />
            </div>

            {state.isAuthenticated ? (
              <div className="flex items-center space-x-4">
                {!state.isAdmin && (
                  <Link
                    to="/wishlist"
                    aria-label="Open saved wishlist"
                    className="p-2 text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                  >
                    <Heart className="h-5 w-5" />
                  </Link>
                )}
                <div className="relative group">
                  <button className="flex items-center space-x-2 p-2 text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                    <User className="h-5 w-5" />
                    <span className="text-sm max-w-[100px] truncate">{state.profile?.full_name || state.user?.email?.split('@')[0] || 'User'}</span>
                  </button>
                  <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-gray-800 rounded-md shadow-lg py-1 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all border border-gray-100 dark:border-gray-700">
                    {state.isAdmin ? (
                      <>
                        <Link
                          to="/admin/dashboard"
                          className="block px-4 py-2 text-sm text-blue-600 dark:text-blue-400 font-semibold hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          Admin Control Center
                        </Link>
                      </>
                    ) : state.profile?.role === 'guide' ? (
                      <>
                        <Link to="/guide/dashboard" className="block px-4 py-2 text-sm text-blue-600 dark:text-blue-400 font-semibold hover:bg-gray-100 dark:hover:bg-gray-700">
                          Guide Dashboard
                        </Link>
                      </>
                    ) : state.profile?.role === 'rental' ? (
                      <>
                        <Link to="/rental/dashboard" className="block px-4 py-2 text-sm text-blue-600 dark:text-blue-400 font-semibold hover:bg-gray-100 dark:hover:bg-gray-700">
                          Car &amp; Bike Rental Hub
                        </Link>
                      </>
                    ) : state.profile?.role === 'vendor' ? (
                      <>
                        <Link
                          to="/shack/dashboard"
                          className="block px-4 py-2 text-sm text-emerald-600 dark:text-emerald-400 font-semibold hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          Shack &amp; Restaurant Hub
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link
                          to="/dashboard"
                          className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          Dashboard
                        </Link>
                        <Link
                          to="/profile"
                          className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          Profile
                        </Link>
                        <Link
                          to="/bookings"
                          className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          My Bookings
                        </Link>
                        <Link
                          to="/payments"
                          className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          My Payments &amp; Receipts
                        </Link>
                      </>
                    )}
                    <button
                      onClick={handleLogout}
                      className="block w-full text-left px-4 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-gray-100 dark:hover:bg-gray-700 border-t border-gray-100 dark:border-gray-700 mt-1"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  to="/login"
                  className="text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium text-sm transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors text-sm"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center space-x-2 md:hidden">
            <ThemeToggle />
            <button
              aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 rounded-md text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 pt-2 pb-4 space-y-1">
          <div className="py-2 border-b border-gray-100 dark:border-gray-700 mb-2 flex justify-between items-center">
            <WeatherWidget compact={true} />
            <div className="flex items-center gap-2">
              <Link
                to="/eco-tourism"
                onClick={() => setIsMenuOpen(false)}
                className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600 font-bold text-xs"
              >
                Eco Hub
              </Link>
              <button
                onClick={() => { setIsMenuOpen(false); setShowSOS(true); }}
                className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-bold text-xs"
              >
                SOS Radar
              </button>
            </div>
          </div>
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setIsMenuOpen(false)}
              className={`block px-3 py-2 rounded-md text-base font-medium ${isActive(item.path)
                ? 'text-blue-600 bg-blue-50 dark:bg-gray-700 dark:text-blue-400 font-semibold'
                : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
            >
              {item.name}
            </Link>
          ))}
          <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            {state.isAuthenticated ? (
              <div className="space-y-1">
                <Link
                  to={
                    state.isAdmin
                      ? "/admin/dashboard"
                      : state.profile?.role === 'guide'
                      ? "/guide/dashboard"
                      : state.profile?.role === 'rental'
                      ? "/rental/dashboard"
                      : state.profile?.role === 'vendor'
                      ? "/shack/dashboard"
                      : "/dashboard"
                  }
                  onClick={() => setIsMenuOpen(false)}
                  className="block px-3 py-2 rounded-md text-base font-semibold text-blue-600 dark:text-blue-400 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  {state.isAdmin
                    ? 'Admin Control Center'
                    : state.profile?.role === 'guide'
                    ? 'Guide Dashboard'
                    : state.profile?.role === 'rental'
                    ? 'Car & Bike Rental Hub'
                    : state.profile?.role === 'vendor'
                    ? 'Shack & Restaurant Hub'
                    : 'Dashboard'}
                </Link>
                {(!state.profile?.role || state.profile?.role === 'user') && !state.isAdmin && (
                  <>
                    <Link
                      to="/profile"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      Profile
                    </Link>
                    <Link
                      to="/bookings"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      My Bookings
                    </Link>
                    <Link
                      to="/payments"
                      onClick={() => setIsMenuOpen(false)}
                      className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      My Payments &amp; Receipts
                    </Link>
                  </>
                )}
                <button
                  onClick={handleLogout}
                  className="block w-full text-left px-3 py-2 rounded-md text-base font-medium text-red-600 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <Link
                  to="/login"
                  onClick={() => setIsMenuOpen(false)}
                  className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setIsMenuOpen(false)}
                  className="block px-3 py-2 rounded-md text-base font-medium bg-blue-600 text-white hover:bg-blue-700"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
      <EmergencySOSModal isOpen={showSOS} onClose={() => setShowSOS(false)} />
    </nav>
  );
};

export default Navbar;