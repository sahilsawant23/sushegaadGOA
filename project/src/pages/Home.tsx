import React from 'react';
import { Link } from 'react-router-dom';
import { Store, Home as HomeIcon, Award, ShoppingBag, Utensils, Sprout, Compass, Leaf, HeartHandshake } from 'lucide-react';
import SEO from '../components/common/SEO';
import Hero from '../components/home/Hero';
import FeaturedTours from '../components/home/FeaturedTours';
import Destinations from '../components/home/Destinations';
import Testimonials from '../components/home/Testimonials';
import EventsSlider from '../components/home/EventsSlider';
import RentalBanner from '../components/home/RentalBanner';
import { useAuth } from '../context/AuthContext';

const COMMUNITY_PILLARS = [
  { title: 'Discover Local Businesses', desc: 'Shacks, eateries, transport & rural operators across all 12 talukas.', to: '/discover', icon: Store, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50' },
  { title: 'Stay with Local Families', desc: 'Verified village stays & family guesthouses keeping income in Goan homes.', to: '/homestays', icon: HomeIcon, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' },
  { title: 'Independent Local Guides', desc: 'Connect directly with Goan storytellers & eco-guides with zero middlemen.', to: '/guides', icon: Award, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50' },
  { title: 'Meet Local Artisans', desc: 'Kunbi weaves, Sattari feni, terracotta & women SHG craft products.', to: '/marketplace', icon: ShoppingBag, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50' },
  { title: 'Taste Authentic Goan Food', desc: 'Home-dining tables, traditional bakeries & verified coastal kitchens.', to: '/culinary-experiences', icon: Utensils, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50' },
  { title: 'Village & Farm Experiences', desc: 'Spice plantations, cashew harvests, toddy tapping & village crafts.', to: '/experiences', icon: Sprout, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/50' },
  { title: 'Hidden Gems & Hinterland', desc: 'Explore Sattari, Sanguem, Quepem & Canacona beyond crowded beaches.', to: '/hidden-gems', icon: Compass, color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/50' },
  { title: 'Responsible Tourism', desc: 'Community etiquette, marine safety & eco-volunteer connections.', to: '/eco-tourism', icon: Leaf, color: 'text-green-600 bg-green-50 dark:bg-green-950/50' }
];

const Home: React.FC = () => {
  const { state: authState } = useAuth();
  return (
    <div className="relative">
      <SEO
        title="Sushegaad GOA — Discover Local. Support Goa. Experience the Real Goa."
        description="Community-first Goa tourism platform connecting travelers directly with Goan family homestays, local guides, village artisans, women-led SHGs, and independent operators."
      />
      <Hero />

      {/* Community-First Ecosystem Section */}
      <section className="py-16 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Local Economic Empowerment
              </span>
              <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white mt-1">
                Every Journey Supports Real Goan Communities
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
                Go beyond commercial tourist hubs. Discover locally owned enterprises, women-led self-help groups, and rural hosts with free, fair organic visibility.
              </p>
            </div>
            {!authState.isAuthenticated && (
              <Link
                to="/vendor/register"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
              >
                <HeartHandshake className="h-4 w-4" />
                <span>Partner With Us — Free</span>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {COMMUNITY_PILLARS.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.title}
                  to={card.to}
                  className="group p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 hover:border-blue-400 hover:shadow-md transition flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${card.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 text-base">
                      {card.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                    Explore →
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <FeaturedTours />
      <RentalBanner />
      <EventsSlider />
      <Destinations />
      <Testimonials />
    </div>
  );
};

export default Home;
