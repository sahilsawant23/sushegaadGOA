import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, User, Heart, Globe, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import WeatherWidget from './WeatherWidget';
import ThemeToggle from './ThemeToggle';
import CurrencySelector from './CurrencySelector';
import EmergencySOSModal from './EmergencySOSModal';

interface NavSubItem {
  name: string;
  path: string;
}

interface NavGroup {
  name: string;
  path: string;
  children?: NavSubItem[];
}

const Navbar: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [showSOS, setShowSOS] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { state, signOut } = useAuth();
  const { t, i18n } = useTranslation();

  const primaryLinks: NavGroup[] = [
    { name: t('nav.home'), path: '/' },
    { name: 'Beaches', path: '/destinations?tab=beaches' },
    { name: t('nav.nightlife'), path: '/nightlife' },
    {
      name: t('nav.destinations'),
      path: '/destinations',
      children: [
        { name: 'All Destinations', path: '/destinations' },
        { name: 'Beaches & Coastline', path: '/destinations?tab=beaches' },
        { name: 'Waterfalls & Nature', path: '/destinations?tab=waterfalls' },
        { name: 'Temples & Heritage', path: '/destinations?tab=temples' },
        { name: 'Churches & Old Goa', path: '/destinations?tab=churches' },
        { name: 'Hidden Gems of Goa', path: '/hidden-gems' },
        { name: 'Live Map Explorer', path: '/map' },
        { name: 'Live Events & Festivals', path: '/events' },
        { name: 'All Live Places', path: '/places' }
      ]
    },
    {
      name: 'Local Goa',
      path: '/discover',
      children: [
        { name: 'Discover Local Businesses', path: '/discover' },
        { name: 'Goan Homestays & Village Stays', path: '/homestays' },
        { name: t('nav.guides'), path: '/guides' },
        { name: 'Village & Farm Experiences', path: '/experiences' },
        { name: t('nav.marketplace'), path: '/marketplace' },
        { name: 'Home Dining & Culinary', path: '/culinary-experiences' },
        { name: 'Eco & Responsible Tourism', path: '/eco-tourism' },
        { name: 'List Your Business — Free', path: '/vendor/register' }
      ]
    },
    { name: t('nav.marketplace'), path: '/marketplace' },
    {
      name: 'Tours & Plan',
      path: '/tours',
      children: [
        { name: t('nav.tours'), path: '/tours' },
        { name: t('nav.rentals'), path: '/rentals' },
        { name: 'AI Trip Planner', path: '/ai-planner' },
        { name: 'Vacation Bundle Builder', path: '/bundle-builder' },
        { name: 'Group Trip Planner', path: '/group-planner' },
        { name: 'Konkani Phrasebook', path: '/konkani-phrasebook' },
        { name: 'About & Contact', path: '/about' }
      ]
    }
  ];

  const mobileSections = [
    {
      heading: 'Explore Goa',
      items: [
        { name: t('nav.home'), path: '/' },
        { name: 'Beaches', path: '/destinations?tab=beaches' },
        { name: t('nav.nightlife'), path: '/nightlife' },
        { name: t('nav.destinations'), path: '/destinations' },
        { name: 'Hidden Gems', path: '/hidden-gems' },
        { name: 'Live Map Explorer', path: '/map' },
        { name: 'Events & Festivals', path: '/events' },
        { name: 'All Live Places', path: '/places' }
      ]
    },
    {
      heading: 'Local Community & Stays',
      items: [
        { name: 'Discover Local Goa', path: '/discover' },
        { name: 'Goan Homestays', path: '/homestays' },
        { name: t('nav.guides'), path: '/guides' },
        { name: 'Village & Farm Experiences', path: '/experiences' },
        { name: t('nav.marketplace'), path: '/marketplace' },
        { name: 'Home Dining & Culinary', path: '/culinary-experiences' },
        { name: 'List Your Business — Free', path: '/vendor/register' }
      ]
    },
    {
      heading: 'Tours, Rentals & Planning',
      items: [
        { name: t('nav.tours'), path: '/tours' },
        { name: t('nav.rentals'), path: '/rentals' },
        { name: 'AI Trip Planner', path: '/ai-planner' },
        { name: 'Vacation Bundle Builder', path: '/bundle-builder' },
        { name: 'Group Trip Planner', path: '/group-planner' },
        { name: 'Konkani Phrasebook', path: '/konkani-phrasebook' },
        { name: 'About & Contact', path: '/contact' }
      ]
    }
  ];

  const isActive = (path: string) => {
    const [pathname, search] = path.split('?');
    if (search) {
      return location.pathname === pathname && location.search === `?${search}`;
    }
    return location.pathname === pathname && (!location.search || pathname !== '/destinations');
  };

  const isGroupActive = (group: NavGroup) =>
    isActive(group.path) || (group.children?.some((c) => isActive(c.path)) ?? false);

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
            <Link to="/" className="flex items-center space-x-2.5 shrink-0">
              <img src="/logo.png" alt="Sushegaad GOA" className="h-11 sm:h-12 w-auto object-contain" />
            </Link>
          </div>

          {/* Unified Desktop & Tablet Navigation */}
          <div className="hidden lg:flex items-center space-x-0.5 xl:space-x-1">
            <div className="hidden xl:block mr-1">
              <WeatherWidget compact={true} />
            </div>
            {primaryLinks.map((group) =>
              group.children ? (
                <div
                  key={group.name}
                  className="relative group"
                  onMouseEnter={() => setOpenDropdown(group.name)}
                  onMouseLeave={() => setOpenDropdown((prev) => (prev === group.name ? null : prev))}
                >
                  <div className="flex items-center">
                    <Link
                      to={group.path}
                      className={`inline-flex items-center gap-1 px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-medium whitespace-nowrap transition-all ${
                        isGroupActive(group)
                          ? 'text-blue-600 bg-blue-50 dark:bg-slate-800 dark:text-blue-400 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{group.name}</span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                    </Link>
                  </div>
                  <div
                    className={`absolute left-0 top-full pt-1.5 w-60 transition-all z-50 ${
                      openDropdown === group.name
                        ? 'opacity-100 visible translate-y-0'
                        : 'opacity-0 invisible -translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:visible'
                    }`}
                  >
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl py-1.5 border border-gray-100 dark:border-gray-700">
                      {group.children.map((sub) => (
                        <Link
                          key={sub.path + sub.name}
                          to={sub.path}
                          onClick={() => setOpenDropdown(null)}
                          className={`block px-4 py-2 text-sm transition-colors ${
                            isActive(sub.path)
                              ? 'bg-blue-50 dark:bg-slate-700 text-blue-600 dark:text-blue-400 font-semibold'
                              : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-blue-600 dark:hover:text-blue-400'
                          }`}
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <Link
                  key={group.path}
                  to={group.path}
                  className={`px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-medium whitespace-nowrap transition-all ${
                    isActive(group.path)
                      ? 'text-blue-600 bg-blue-50 dark:bg-slate-800 dark:text-blue-400 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {group.name}
                </Link>
              )
            )}
          </div>

          {/* User Section & Toggles */}
          <div className="hidden lg:flex items-center space-x-2.5 shrink-0">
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

          {/* Mobile & Tablet menu button */}
          <div className="flex items-center space-x-2 lg:hidden">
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

      {/* Mobile & Tablet unified menu */}
      {isMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 pt-2 pb-5 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="py-2 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center gap-2">
            <WeatherWidget compact={true} />
            <div className="flex items-center gap-2">
              <select
                aria-label="Select display language mobile"
                value={i18n.language?.split('-')[0] || 'en'}
                onChange={(e) => i18n.changeLanguage(e.target.value)}
                className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded-lg text-xs font-semibold"
              >
                <option value="en">EN</option>
                <option value="kok">कोंकणी</option>
                <option value="mr">मराठी</option>
                <option value="hi">हिन्दी</option>
              </select>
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

          {mobileSections.map((sec) => (
            <div key={sec.heading} className="space-y-1">
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {sec.heading}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {sec.items.map((item) => (
                  <Link
                    key={item.path + item.name}
                    to={item.path}
                    onClick={() => setIsMenuOpen(false)}
                    className={`block px-3 py-2 rounded-lg text-sm font-medium ${
                      isActive(item.path)
                        ? 'text-blue-600 bg-blue-50 dark:bg-gray-700 dark:text-blue-400 font-semibold'
                        : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    {item.name}
                  </Link>
                ))}
              </div>
            </div>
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