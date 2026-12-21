import React, { useState, useEffect } from 'react';
import { Calendar, MapPin, DollarSign, Loader, Compass, Route, RotateCcw, Download, Printer, Send, CheckCircle2, Users, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import { goaBeaches } from '../data/beachesData';
import { goaNightlife } from '../data/nightlifeData';
import { goaChurches } from '../data/churchData';
import { goaWaterfalls } from '../data/waterfallData';
import { goaTemples } from '../data/templeData';

interface ItineraryItem {
  time: string;
  place: string;
  description: string;
  budget: string;
  distance: string;
  type: 'internal' | 'external';
  placeId?: number | string;
  placeCategory?: string;
}

interface ItineraryDay {
  day: number;
  title: string;
  activities: ItineraryItem[];
}

const INTERESTS_OPTIONS = [
  { id: 'beaches', label: 'Pristine Beaches', category: 'Beaches' },
  { id: 'nightlife', label: 'Nightlife & Clubs', category: 'Nightlife' },
  { id: 'history', label: 'Heritage & History', category: 'Heritage' },
  { id: 'adventure', label: 'Adventure & Water Sports', category: 'Adventure' },
  { id: 'food', label: 'Goan Food & Shacks', category: 'Food' },
  { id: 'spiritual', label: 'Temples & Churches', category: 'Spiritual' },
  { id: 'nature', label: 'Nature & Waterfalls', category: 'Nature' },
];

const generateFallbackItinerary = (daysNum: number, budgetStr: string, interestsList: string[]): ItineraryDay[] => {
  const beachesPool = goaBeaches.length > 0 ? goaBeaches : [];
  const nightlifePool = goaNightlife.filter(n => n.type === 'Nightclub' || n.type === 'Beach Shack' || n.type === 'Bar');
  const heritagePool = [...goaChurches, ...goaTemples];
  const naturePool = goaWaterfalls.length > 0 ? goaWaterfalls : goaBeaches;
  const foodPool = goaNightlife.filter(n => n.type === 'Restaurant & Bar');

  const getPoolForInterest = (interest: string) => {
    switch (interest) {
      case 'beaches': return beachesPool;
      case 'nightlife': return nightlifePool;
      case 'history': return heritagePool;
      case 'adventure': return beachesPool; 
      case 'food': return foodPool;
      case 'spiritual': return heritagePool;
      case 'nature': return naturePool;
      default: return beachesPool;
    }
  };

  const selected = interestsList.length > 0 ? interestsList : ['beaches', 'food', 'nightlife'];

  return Array.from({ length: daysNum }).map((_, i) => {
    const dayNum = i + 1;
    
    const morningInterest = selected[i % selected.length];
    const afternoonInterest = selected[(i + 1) % selected.length];
    const eveningInterest = selected[(i + 2) % selected.length];

    const morningPool = getPoolForInterest(morningInterest);
    const afternoonPool = getPoolForInterest(afternoonInterest);
    const eveningPool = getPoolForInterest(eveningInterest);

    const morningItem = morningPool[i % morningPool.length] || beachesPool[0];
    const afternoonItem = afternoonPool[(i + 1) % afternoonPool.length] || foodPool[0];
    const eveningItem = eveningPool[(i + 2) % eveningPool.length] || nightlifePool[0];

    const titleMap: Record<string, string> = {
      beaches: 'Coastal Vibes',
      nightlife: 'Party Night',
      history: 'Heritage Walk',
      adventure: 'Thrill Seekers',
      food: 'Culinary Delight',
      spiritual: 'Spiritual Journey',
      nature: 'Nature Escape'
    };

    const theme = `${titleMap[morningInterest] || 'Goan'} & ${titleMap[afternoonInterest] || 'Explore'} Experience`;

    const getCategory = (item: any, interest: string) => {
      if (interest === 'beaches') return 'beach';
      if (interest === 'nature') return 'waterfall';
      if (item?.type === 'Church') return 'church';
      if (item?.type === 'Temple') return 'temple';
      return 'place';
    };

    return {
      day: dayNum,
      title: `Day ${dayNum}: ${theme}`,
      activities: [
        {
          time: '09:00 AM - 12:30 PM',
          place: morningItem.name || (morningItem as any).title,
          description: morningItem.description || `Enjoy the best of Goa's ${morningInterest}.`,
          budget: budgetStr.includes('USD') ? '$10 - $25' : '₹500 - ₹1500',
          distance: '5 km from stay',
          type: 'internal',
          placeId: morningItem.id,
          placeCategory: getCategory(morningItem, morningInterest)
        },
        {
          time: '01:00 PM - 04:00 PM',
          place: afternoonItem.name || (afternoonItem as any).title,
          description: afternoonItem.description || `Relax and experience Goan ${afternoonInterest}.`,
          budget: budgetStr.includes('USD') ? '$15 - $35' : '₹800 - ₹2500',
          distance: '8 km from morning spot',
          type: 'internal',
          placeId: afternoonItem.id,
          placeCategory: getCategory(afternoonItem, afternoonInterest)
        },
        {
          time: '05:00 PM - 10:00 PM',
          place: eveningItem.name || (eveningItem as any).title,
          description: eveningItem.description || `Unwind with Goa's vibrant ${eveningInterest}.`,
          budget: budgetStr.includes('USD') ? '$20 - $50' : '₹1000 - ₹3000',
          distance: '6 km from afternoon spot',
          type: 'internal',
          placeId: eveningItem.id,
          placeCategory: getCategory(eveningItem, eveningInterest)
        }
      ]
    };
  });
};

const AITripPlanner: React.FC = () => {
  const { state: authState } = useAuth();
  // Load initial values from localStorage to persist state when hitting "back"
  const [days, setDays] = useState<number>(() => {
    const saved = localStorage.getItem('ai_planner_days');
    return saved ? parseInt(saved, 10) : 3;
  });
  const [budgetAmount, setBudgetAmount] = useState<number>(() => {
    const saved = localStorage.getItem('ai_planner_budget_amount');
    return saved ? parseInt(saved, 10) : 15000;
  });
  const [currency, setCurrency] = useState<string>(() => {
    return localStorage.getItem('ai_planner_currency') || 'INR';
  });
  const [selectedInterests, setSelectedInterests] = useState<string[]>(() => {
    const saved = localStorage.getItem('ai_planner_interests');
    return saved ? JSON.parse(saved) : [];
  });
  const [itinerary, setItinerary] = useState<ItineraryDay[] | null>(() => {
    const saved = localStorage.getItem('ai_planner_itinerary');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(false);

  // Customer trip arrangement request state
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqStartDate, setReqStartDate] = useState('');
  const [reqTravelers, setReqTravelers] = useState(2);
  const [reqNotes, setReqNotes] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [submittedRequestId, setSubmittedRequestId] = useState<string | null>(null);

  useEffect(() => {
    if (authState.profile) {
      setReqName(prev => prev || authState.profile.full_name || '');
      setReqEmail(prev => prev || authState.profile.email || '');
      setReqPhone(prev => prev || authState.profile.phone || '');
    } else if (authState.user?.email) {
      setReqEmail(prev => prev || authState.user.email);
    }
  }, [authState.profile, authState.user]);

  // Sync state values to localStorage
  useEffect(() => {
    localStorage.setItem('ai_planner_days', days.toString());
  }, [days]);

  useEffect(() => {
    localStorage.setItem('ai_planner_budget_amount', budgetAmount.toString());
  }, [budgetAmount]);

  useEffect(() => {
    localStorage.setItem('ai_planner_currency', currency);
  }, [currency]);

  useEffect(() => {
    localStorage.setItem('ai_planner_interests', JSON.stringify(selectedInterests));
  }, [selectedInterests]);

  const toggleInterest = (id: string) => {
    setSelectedInterests((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedInterests.length === 0) {
      toast.error('Please select at least one interest!');
      return;
    }
    setLoading(true);
    setItinerary(null);
    localStorage.removeItem('ai_planner_itinerary');

    const formattedInterests = selectedInterests
      .map((id) => INTERESTS_OPTIONS.find((opt) => opt.id === id)?.category)
      .join(', ');

    try {
      const response = await fetch(`${API_BASE_URL}/ai/plan-itinerary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          days,
          budget: `${currency} ${budgetAmount}`,
          interests: formattedInterests,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        setItinerary(data.itinerary);
        localStorage.setItem('ai_planner_itinerary', JSON.stringify(data.itinerary));
        toast.success('Your personalized Goan getaway is ready!');
      } else {
        console.warn('Backend itinerary API returned non-200, generating smart local itinerary...');
        const fallback = generateFallbackItinerary(days, `${currency} ${budgetAmount}`, selectedInterests);
        setItinerary(fallback);
        localStorage.setItem('ai_planner_itinerary', JSON.stringify(fallback));
        toast.success('Your personalized Goan getaway is ready!');
      }
    } catch (error) {
      console.warn('Backend API offline or network error, generating smart local itinerary:', error);
      const fallback = generateFallbackItinerary(days, `${currency} ${budgetAmount}`, selectedInterests);
      setItinerary(fallback);
      localStorage.setItem('ai_planner_itinerary', JSON.stringify(fallback));
      toast.success('Your personalized Goan getaway is ready!');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setDays(3);
    setBudgetAmount(15000);
    setCurrency('INR');
    setSelectedInterests([]);
    setItinerary(null);
    setSubmittedRequestId(null);
    localStorage.removeItem('ai_planner_days');
    localStorage.removeItem('ai_planner_budget_amount');
    localStorage.removeItem('ai_planner_currency');
    localStorage.removeItem('ai_planner_interests');
    localStorage.removeItem('ai_planner_itinerary');
    toast.success('Planner reset successfully.');
  };

  const handleRemoveActivity = (dayNum: number, activityIdx: number) => {
    if (!itinerary) return;
    const updated = itinerary.map(d => {
      if (d.day !== dayNum) return d;
      if (d.activities.length <= 1) {
        toast.error('Each day must keep at least one activity.');
        return d;
      }
      return { ...d, activities: d.activities.filter((_, i) => i !== activityIdx) };
    });
    setItinerary(updated);
    localStorage.setItem('ai_planner_itinerary', JSON.stringify(updated));
    setSubmittedRequestId(null);
  };

  const buildItineraryText = () => {
    if (!itinerary) return '';
    const interestLabels = selectedInterests
      .map(id => INTERESTS_OPTIONS.find(o => o.id === id)?.category)
      .filter(Boolean)
      .join(', ');

    const header = [
      '========================================',
      '       SUSHEGAAD GOA - TRIP ITINERARY   ',
      '========================================',
      `Duration : ${days} Day(s)`,
      `Budget   : ${currency} ${budgetAmount}`,
      interestLabels ? `Interests: ${interestLabels}` : null,
      `Generated: ${new Date().toLocaleDateString()}`,
      '========================================',
      ''
    ].filter(Boolean).join('\n');

    const body = itinerary.map(day => {
      const acts = day.activities.map(a => [
        `  * ${a.time} — ${a.place}`,
        `    Budget: ${a.budget || 'N/A'} | Distance: ${a.distance || 'N/A'}`,
        `    ${a.description}`
      ].join('\n')).join('\n\n');
      return `${day.title}\n${'-'.repeat(day.title.length)}\n${acts}`;
    }).join('\n\n');

    return `${header}\n${body}\n\nPlanned with Sushegaad GOA • Need us to arrange this? Submit your plan on the AI Itinerary Planner page!`;
  };

  const handleDownloadTxt = () => {
    if (!itinerary) return;
    const content = buildItineraryText();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Goa-${days}Day-Itinerary.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Itinerary downloaded!');
  };

  const handleDownloadPdf = () => {
    if (!itinerary) return;
    const escapeHtml = (str: string) =>
      String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const interestLabels = selectedInterests
      .map(id => INTERESTS_OPTIONS.find(o => o.id === id)?.category)
      .filter(Boolean)
      .join(', ');

    const daysHtml = itinerary.map(day => `
      <div class="day-card">
        <h2>${escapeHtml(day.title)}</h2>
        ${day.activities.map(a => `
          <div class="activity">
            <div class="meta">${escapeHtml(a.time)} &bull; ${escapeHtml(a.budget || '')} &bull; ${escapeHtml(a.distance || '')}</div>
            <div class="place">${escapeHtml(a.place)}</div>
            <p>${escapeHtml(a.description)}</p>
          </div>
        `).join('')}
      </div>
    `).join('');

    const printWin = window.open('', '_blank', 'width=900,height=700');
    if (!printWin) {
      window.print();
      return;
    }

    printWin.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Sushegaad GOA - ${days}-Day Itinerary</title>
          <style>
            body { font-family: Arial, sans-serif; color: #0f172a; padding: 32px; max-width: 820px; margin: 0 auto; }
            .header { border-bottom: 2px solid #2563eb; padding-bottom: 16px; margin-bottom: 24px; }
            .header h1 { margin: 0 0 6px 0; color: #1e3a8a; font-size: 26px; }
            .summary { color: #475569; font-size: 14px; }
            .day-card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 18px; margin-bottom: 18px; page-break-inside: avoid; }
            .day-card h2 { margin: 0 0 12px 0; color: #2563eb; font-size: 18px; }
            .activity { border-left: 3px solid #93c5fd; padding-left: 12px; margin-bottom: 14px; }
            .meta { font-size: 12px; color: #2563eb; font-weight: bold; text-transform: uppercase; }
            .place { font-size: 15px; font-weight: bold; margin: 4px 0; }
            .activity p { margin: 0; font-size: 13px; color: #334155; line-height: 1.5; }
            @media print { body { padding: 12px; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Sushegaad GOA — Custom Travel Itinerary</h1>
            <div class="summary">Duration: ${days} Day(s) &bull; Budget: ${escapeHtml(currency)} ${budgetAmount}${interestLabels ? ` &bull; Interests: ${escapeHtml(interestLabels)}` : ''}</div>
          </div>
          ${daysHtml}
        </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 300);
  };

  const handleRequestArrangement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itinerary || itinerary.length === 0) {
      toast.error('Please generate an itinerary first.');
      return;
    }
    if (!reqName.trim() || !reqEmail.trim() || !reqPhone.trim()) {
      toast.error('Please enter your name, email, and phone/WhatsApp number.');
      return;
    }

    setSubmittingRequest(true);
    try {
      const interestLabels = selectedInterests
        .map(id => INTERESTS_OPTIONS.find(o => o.id === id)?.category)
        .filter(Boolean)
        .join(', ');

      const res = await fetch(`${API_BASE_URL}/ai/request-arrangement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: reqName.trim(),
          email: reqEmail.trim(),
          phone: reqPhone.trim(),
          startDate: reqStartDate,
          travelers: reqTravelers,
          days,
          budget: `${currency} ${budgetAmount}`,
          interests: interestLabels,
          notes: reqNotes.trim(),
          itinerary
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Could not submit request');
      }

      setSubmittedRequestId(data.requestId || 'SUBMITTED');
      toast.success(data.message || 'Your custom itinerary has been sent to our team!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send itinerary request');
    } finally {
      setSubmittingRequest(false);
    }
  };

  return (
    <div className="pt-24 pb-16 min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-200">
      <div className="container mx-auto px-4 max-w-5xl">
        
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full mb-4 text-blue-600 dark:text-blue-400">
            <Compass className="w-8 h-8" />
          </div>
          <h1 className="text-3xl md:text-5xl font-bold text-gray-900 dark:text-white mb-3">
            AI Itinerary Planner
          </h1>
          <p className="text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Plan your trip to Goa in real-time. Select your duration, budget, and interests to generate a custom day-by-day plan.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Form Side */}
          <div className="lg:col-span-5 bg-white dark:bg-gray-800 rounded-xl p-6 shadow-md border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Trip Preferences
              </h2>
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center text-xs font-semibold text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 gap-1 transition-colors"
                title="Reset preferences and itinerary"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Trip Duration (Days)
                </label>
                <div className="relative flex items-center">
                  <Calendar className="w-5 h-5 absolute left-3 text-gray-400" />
                  <input
                    type="number"
                    min="1"
                    max="14"
                    value={days}
                    onChange={(e) => setDays(parseInt(e.target.value, 10))}
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Trip Budget
                </label>
                <div className="flex gap-2">
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="py-2.5 px-3 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white font-semibold outline-none"
                  >
                    <option value="INR">₹ INR</option>
                    <option value="USD">$ USD</option>
                    <option value="EUR">€ EUR</option>
                  </select>
                  <div className="relative flex-grow flex items-center">
                    <DollarSign className="w-5 h-5 absolute left-3 text-gray-400" />
                    <input
                      type="number"
                      min="100"
                      value={budgetAmount}
                      onChange={(e) => setBudgetAmount(parseInt(e.target.value, 10) || 0)}
                      placeholder="Amount"
                      className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none text-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                  Interests
                </label>
                <div className="flex flex-wrap gap-2">
                  {INTERESTS_OPTIONS.map((interest) => {
                    const isSelected = selectedInterests.includes(interest.id);
                    return (
                      <button
                        type="button"
                        key={interest.id}
                        onClick={() => toggleInterest(interest.id)}
                        className={`px-3 py-2 rounded-full text-xs font-semibold transition-all border ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                            : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {interest.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-base transition-colors flex items-center justify-center gap-2 disabled:opacity-70 shadow"
              >
                {loading ? (
                  <>
                    <Loader className="w-5 h-5 animate-spin" /> Generating...
                  </>
                ) : (
                  'Plan My Trip'
                )}
              </button>
            </form>
          </div>

          {/* Results Side */}
          <div className="lg:col-span-7">
            {itinerary ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                      Your Travel Plan
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Download your plan or send it to our team to arrange everything for you.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadTxt}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors shadow-sm"
                    >
                      <Download className="w-3.5 h-3.5" /> Download (.txt)
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors shadow-sm"
                    >
                      <Printer className="w-3.5 h-3.5" /> Save PDF / Print
                    </button>
                  </div>
                </div>

                {itinerary.map((day) => (
                  <div
                    key={day.day}
                    className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 shadow-sm"
                  >
                    <h3 className="text-lg font-bold text-blue-600 dark:text-blue-400 mb-6 flex items-center">
                      <span className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 flex items-center justify-center mr-3 font-bold text-sm">
                        {day.day}
                      </span>
                      {day.title}
                    </h3>

                    <div className="relative border-l-2 border-gray-200 dark:border-gray-700 ml-4 pl-6 space-y-8">
                      {day.activities.map((activity, idx) => {
                        const isInternal = activity.type === 'internal' && activity.placeId && activity.placeCategory;
                        const placeCategoryLower = activity.placeCategory ? activity.placeCategory.toLowerCase() : '';

                        return (
                          <div key={idx} className="relative">
                            {/* Dot marker */}
                            <div className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-gray-800 bg-blue-600" />
                            
                            <div>
                              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                                  {activity.time}
                                </span>
                                {activity.type === 'external' ? (
                                  <span className="text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 px-2 py-0.5 rounded font-semibold">
                                    Real-time External
                                  </span>
                                ) : (
                                  <span className="text-[10px] bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400 px-2 py-0.5 rounded font-semibold">
                                    Website Place
                                  </span>
                                )}
                                {activity.budget && (
                                  <span className="text-[10px] bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded font-medium flex items-center gap-0.5">
                                    <DollarSign className="w-3 h-3 text-gray-400" /> {activity.budget}
                                  </span>
                                )}
                                {activity.distance && (
                                  <span className="text-[10px] bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded font-medium flex items-center gap-0.5">
                                    <Route className="w-3 h-3 text-gray-400" /> {activity.distance}
                                  </span>
                                )}
                                {day.activities.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveActivity(day.day, idx)}
                                    title="Remove this stop from your plan"
                                    className="ml-auto text-gray-400 hover:text-red-500 transition-colors p-0.5"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              <h4 className="text-base font-bold text-gray-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                                <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                                {isInternal ? (
                                  <Link 
                                    to={`/destination/${placeCategoryLower}/${activity.placeId}`} 
                                    className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 hover:underline transition-colors flex items-center gap-1"
                                  >
                                    {activity.place}
                                    <span className="text-[10px] font-normal text-gray-400">(View Site Details)</span>
                                  </Link>
                                ) : (
                                  activity.place
                                )}
                              </h4>
                              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                                {activity.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Send Itinerary to Team for Custom Arrangement */}
                <div className="bg-white dark:bg-gray-800 border border-blue-200 dark:border-blue-900/50 rounded-xl p-6 shadow-md">
                  <div className="mb-4">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                      <Send className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      Want Us to Arrange This Entire Trip?
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      Submit your created itinerary with any customizations or special needs. Our Goa travel team will book your stays, transport, tours, and activities as planned.
                    </p>
                  </div>

                  {submittedRequestId ? (
                    <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-5 text-emerald-900 dark:text-emerald-200">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <h4 className="font-bold text-base">
                            Request Submitted! Reference: {submittedRequestId}
                          </h4>
                          <p className="text-sm mt-1 opacity-90">
                            We received your {days}-day Goa itinerary and customization notes. Our team will reach out to <strong>{reqPhone}</strong> / <strong>{reqEmail}</strong> shortly to finalize all arrangements.
                          </p>
                          <button
                            type="button"
                            onClick={() => setSubmittedRequestId(null)}
                            className="mt-3 text-xs font-semibold underline hover:no-underline"
                          >
                            Edit or send another request
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleRequestArrangement} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={reqName}
                            onChange={(e) => setReqName(e.target.value)}
                            placeholder="Your full name"
                            className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            Email Address *
                          </label>
                          <input
                            type="email"
                            required
                            value={reqEmail}
                            onChange={(e) => setReqEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            Phone / WhatsApp Number *
                          </label>
                          <input
                            type="tel"
                            required
                            value={reqPhone}
                            onChange={(e) => setReqPhone(e.target.value)}
                            placeholder="+91 98XXXXXXXX"
                            className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                              Start Date
                            </label>
                            <input
                              type="date"
                              value={reqStartDate}
                              onChange={(e) => setReqStartDate(e.target.value)}
                              className="w-full px-2.5 py-2 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1">
                              <Users className="w-3 h-3" /> Travelers
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="50"
                              value={reqTravelers}
                              onChange={(e) => setReqTravelers(parseInt(e.target.value, 10) || 1)}
                              className="w-full px-2.5 py-2 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Your Customizations & Special Needs (Optional)
                        </label>
                        <textarea
                          rows={3}
                          value={reqNotes}
                          onChange={(e) => setReqNotes(e.target.value)}
                          placeholder="E.g., Need MOPA airport pickup, 2 scooters or Thar rental, beachfront stay in South Goa, vegetarian meals, local guide..."
                          className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submittingRequest}
                        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-70 shadow"
                      >
                        {submittingRequest ? (
                          <>
                            <Loader className="w-4 h-4 animate-spin" /> Sending Itinerary...
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" /> Send Us This Itinerary to Arrange
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-[350px] bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 flex flex-col items-center justify-center p-6 text-center shadow-sm">
                <Compass className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-4" />
                <h3 className="text-lg font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Ready to Plan?
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs">
                  Fill in your choices on the left and click the button to design your Goan holiday program.
                </p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default AITripPlanner;
