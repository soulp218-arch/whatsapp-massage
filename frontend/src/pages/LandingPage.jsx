import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowUpRight,
  Menu,
  X,
  MessageSquare,
  CheckCircle2,
  FileSpreadsheet,
  Send,
  FileCode2,
  Smartphone,
  ShieldCheck,
  Zap,
  ChevronDown,
  CheckCheck,
  BarChart3,
  Clock,
  CreditCard,
  Layers,
  Sun,
  Moon,
  Star,
  XCircle,
} from 'lucide-react';
import api from '../api/axios';

const FALLBACK_PLANS = [
  {
    id: 2,
    name: 'Basic Plan',
    description: 'Ideal for small businesses & startups.',
    price_inr: 1499,
    yearly_price_inr: 14390,
    duration_days: 30,
    total_credits: 1000,
    daily_limit: 200,
    features: [
      '1,000 Message Credits / Month',
      '200 Messages / Day Limit',
      'Meta Approved Templates & Media Posts',
      'Excel Import/Export + Delivery Reports',
    ],
  },
  {
    id: 3,
    name: 'Standard Plan',
    description: 'Best for growing teams & regular broadcasts.',
    price_inr: 3999,
    yearly_price_inr: 38390,
    duration_days: 30,
    total_credits: 4000,
    daily_limit: 600,
    features: [
      '4,000 Message Credits / Month',
      '600 Messages / Day Limit',
      '300+ Background Queue Broadcasts',
      'Normal SMS Auto-Fallback Support',
    ],
  },
  {
    id: 4,
    name: 'Premium Plan',
    description: 'High-volume campaigns for agencies & enterprises.',
    price_inr: 8999,
    yearly_price_inr: 86390,
    duration_days: 30,
    total_credits: 12000,
    daily_limit: 2000,
    features: [
      '12,000 Message Credits / Month',
      '2,000 Messages / Day Limit',
      'Priority Background Queue',
      'Telecalling CRM & Admin Notes Included',
    ],
    has_calling: true,
  },
  {
    id: 5,
    name: 'Calling CRM Pro',
    description: 'Dedicated Telecalling Sheet, Call History & Admin Notes.',
    price_inr: 1999,
    yearly_price_inr: 19190,
    duration_days: 30,
    total_credits: 500,
    daily_limit: 100,
    features: [
      'Unlimited Calling Sheet Excel Import',
      'Live Call Status & Admin Notes Sync',
      'Full Call History Timeline & Exports',
      '500 Bonus WhatsApp Follow-Up Credits',
    ],
    has_calling: true,
  },
];

const USE_CASES = [
  {
    id: 'ecommerce',
    label: 'E-Commerce & Retail',
    title: 'Flash Sales & Order Alerts',
    desc: 'Send Limited-Time Offer templates with Copy Code buttons and automated shipping updates.',
    sample: 'Hi Rahul, our Weekend Flash Sale is LIVE! Use code SAVE20 for 20% off before midnight.',
    badge: '3.4x Higher Conversion',
  },
  {
    id: 'agencies',
    label: 'Agencies & Marketers',
    title: '300+ Bulk Client Broadcasts',
    desc: 'Import client Excel sheets in seconds, queue 300+ broadcasts safely, and export Sent vs Not Sent reports.',
    sample: 'Hello Priya, your monthly campaign report is ready! Click below to view live metrics.',
    badge: 'Zero Timeout Queue',
  },
  {
    id: 'services',
    label: 'Clinics & Local Services',
    title: 'Reminders + SMS Fallback',
    desc: 'Send appointment reminders on WhatsApp, with automatic Normal SMS fallback for non-WhatsApp numbers.',
    sample: 'Hi Amit, reminder for your appointment tomorrow at 11:00 AM. Reply YES to confirm.',
    badge: '99.4% Reach Guaranteed',
  },
  {
    id: 'calling',
    label: 'Telecalling & Sales Teams',
    title: 'Calling Sheet & Live Admin Notes',
    desc: 'Upload calling Excel sheets, let callers mark Connected / Not Answered / Callback, and sync live remarks back to your dashboard.',
    sample: 'Status: Callback • Note by Caller: Asked for callback tomorrow at 11:00 AM.',
    badge: 'Real-Time Call Sync',
  },
];

const TESTIMONIALS = [
  {
    name: 'Rohan Mehta',
    role: 'Founder, TrendKart India',
    quote: 'We switched from expensive tools to WA Client. Excel import + 1-click offer templates doubled our repeat orders.',
  },
  {
    name: 'Ananya Sharma',
    role: 'Growth Lead, PixelWave Agency',
    quote: 'Exporting Sent vs Not Sent Excel sheets and Normal SMS auto-fallback saved us hours every single week.',
  },
  {
    name: 'Vikram Patel',
    role: 'Director, Patel Diagnostics',
    quote: 'Zero Meta API headache. We signed up for the 7-day trial and started sending appointment reminders in 2 minutes.',
  },
];

const FAQS = [
  {
    q: 'Do I need to set up my own Meta WhatsApp API?',
    a: 'No! We handle the entire WhatsApp Cloud API infrastructure for you. Just sign up for the 7-Day Free Trial, upload your Excel contacts, and start sending in 1 click.',
  },
  {
    q: 'How does the 7-Day Free Trial work?',
    a: 'As soon as you register, your account gets 50 free message credits and a 10 messages/day limit for 7 days — no credit card required.',
  },
  {
    q: 'What happens if a contact is not on WhatsApp?',
    a: 'Our Normal SMS Auto-Fallback automatically detects failed WhatsApp deliveries and sends a standard SMS via Fast2SMS or Twilio so you never miss a customer.',
  },
  {
    q: 'Can I upload Excel (.xlsx) sheets and export Sent vs Not Sent?',
    a: 'Yes! Upload any .xlsx, .xls, or .csv sheet with Name, Mobile Number, and optional Email. You can filter by Sent, Not Sent, or Failed and export separate Excel sheets.',
  },
  {
    q: 'How does the Telecalling CRM & Admin Notes module work?',
    a: 'Upload your calling Excel sheet in the Calling CRM tab. Callers and Admins can dial leads, mark outcomes (Connected, Not Answered, Busy, Callback, Interested), and add notes that appear live on your account with full call history.',
  },
];

const MARQUEE_BRANDS = [
  'CoreOS',
  'Leapyear',
  'EasyTax',
  'Foresight',
  'Peregrin',
  'NovaRetail',
  'FinPulse',
  'CloudCart',
];

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] },
  }),
};

export default function LandingPage() {
  const [isDark, setIsDark] = useState(() => localStorage.getItem('landing_theme') !== 'light');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [plans, setPlans] = useState(FALLBACK_PLANS);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [activeUseCase, setActiveUseCase] = useState(USE_CASES[0].id);
  const [openFaq, setOpenFaq] = useState(0);

  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const phoneY = useTransform(heroScroll, [0, 1], [0, -45]);
  const leftCardX = useTransform(heroScroll, [0, 1], [0, -25]);
  const rightCardX = useTransform(heroScroll, [0, 1], [0, 25]);

  useEffect(() => {
    localStorage.setItem('landing_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    api
      .get('/plans')
      .then((res) => {
        const list = (res.data?.data || []).filter((p) => !p.is_trial);
        if (list.length > 0) setPlans(list);
      })
      .catch(() => {});
  }, []);

  const isYearly = billingCycle === 'yearly';
  const currentUseCase = USE_CASES.find((u) => u.id === activeUseCase) || USE_CASES[0];

  const cardSurface = isDark
    ? 'bg-white/[0.04] border-white/10 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-900 shadow-xs';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-600';
  const headingText = isDark ? 'text-white' : 'text-slate-900';

  return (
    <div
      className={`min-h-screen overflow-x-hidden transition-colors duration-300 ${
        isDark ? 'bg-[#070B14] text-slate-100' : 'bg-[#F7F9F8] text-slate-900'
      }`}
    >
      {/* Top Scroll Progress Bar */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-emerald-400 via-cyan-400 to-indigo-400 origin-left z-[60]"
      />

      {/* Sticky Glassmorphic Navbar */}
      <header
        className={`sticky top-0 z-50 backdrop-blur-xl border-b transition-colors ${
          isDark
            ? 'bg-[#070B14]/80 border-white/10'
            : 'bg-[#F7F9F8]/85 border-slate-200/70'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-lg transition group-hover:scale-105 ${
                isDark
                  ? 'bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-emerald-500/20'
                  : 'bg-[#163020] text-emerald-300 shadow-emerald-950/15'
              }`}
            >
              <MessageSquare className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className={`font-bold text-lg tracking-tight ${headingText}`}>WA Client</span>
          </Link>

          <nav className={`hidden md:flex items-center gap-7 text-sm font-medium ${mutedText}`}>
            <a href="#top" className={`hover:text-emerald-500 transition ${headingText}`}>
              Home
            </a>
            <a href="#features" className="hover:text-emerald-500 transition">
              Features
            </a>
            <a href="#use-cases" className="hover:text-emerald-500 transition">
              Use Cases
            </a>
            <a href="#compare" className="hover:text-emerald-500 transition">
              Compare
            </a>
            <a href="#pricing" className="hover:text-emerald-500 transition">
              Pricing
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {/* Day / Night Toggle */}
            <button
              type="button"
              onClick={() => setIsDark((p) => !p)}
              aria-label="Toggle Day/Night Mode"
              className={`p-2 rounded-xl border transition cursor-pointer ${
                isDark
                  ? 'bg-white/5 border-white/15 text-amber-300 hover:bg-white/10'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <motion.div
                key={isDark ? 'sun' : 'moon'}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                transition={{ duration: 0.25 }}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </motion.div>
            </button>

            <Link
              to="/login"
              className={`px-3.5 py-2 text-sm font-semibold transition ${
                isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Login
            </Link>
            <Link
              to="/register"
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold shadow-lg transition hover:-translate-y-0.5 ${
                isDark
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-emerald-500/20'
                  : 'bg-[#163020] hover:bg-[#1f422d] text-white shadow-emerald-950/15'
              }`}
            >
              Start Free Trial
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDark((p) => !p)}
              className={`p-2 rounded-xl border ${
                isDark ? 'bg-white/5 border-white/15 text-amber-300' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenu((p) => !p)}
              className={`p-2 rounded-xl ${isDark ? 'text-slate-300 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-200/60'}`}
            >
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenu && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className={`md:hidden border-b px-4 py-4 space-y-3 overflow-hidden ${
                isDark ? 'bg-[#0D1322] border-white/10' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex flex-col space-y-2 text-sm font-medium">
                <a href="#top" onClick={() => setMobileMenu(false)} className="py-1.5">
                  Home
                </a>
                <a href="#features" onClick={() => setMobileMenu(false)} className="py-1.5">
                  Features
                </a>
                <a href="#use-cases" onClick={() => setMobileMenu(false)} className="py-1.5">
                  Use Cases
                </a>
                <a href="#pricing" onClick={() => setMobileMenu(false)} className="py-1.5">
                  Pricing
                </a>
              </div>
              <div className="pt-2 border-t border-white/10 flex gap-2">
                <Link
                  to="/login"
                  className={`flex-1 py-2.5 text-center rounded-xl border text-sm font-semibold ${
                    isDark ? 'border-white/15 text-white' : 'border-slate-200 text-slate-800'
                  }`}
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="flex-1 py-2.5 text-center rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-sm font-bold"
                >
                  Start Free Trial
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero Section */}
      <section ref={heroRef} id="top" className="relative pt-12 sm:pt-16 pb-20 overflow-hidden">
        {isDark ? (
          <>
            <motion.div
              animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.5, 0.3] }}
              transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-32 left-1/4 w-[500px] h-[500px] rounded-full bg-emerald-500/20 blur-[130px] pointer-events-none"
            />
            <motion.div
              animate={{ scale: [1.1, 1, 1.1], opacity: [0.25, 0.45, 0.25] }}
              transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute top-20 right-1/5 w-[450px] h-[450px] rounded-full bg-cyan-500/20 blur-[130px] pointer-events-none"
            />
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff06_1px,transparent_1px),linear-gradient(to_bottom,#ffffff06_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none" />
          </>
        ) : (
          <div className="absolute inset-x-0 bottom-0 h-[420px] bg-gradient-to-b from-[#F7F9F8] via-[#DCE7DF] to-[#4A6B53]/70 pointer-events-none" />
        )}

        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center relative z-10">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border backdrop-blur-md text-xs font-medium mb-6 ${
              isDark
                ? 'bg-white/5 border-white/15 text-emerald-300'
                : 'bg-white border-slate-200 text-emerald-800 shadow-xs'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            WhatsApp Cloud + Normal SMS Automation
          </motion.div>

          <motion.h1
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.08}
            className={`text-4xl sm:text-6xl lg:text-[66px] font-extrabold tracking-tight leading-[1.06] ${headingText}`}
          >
            Smarter WhatsApp{' '}
            <span
              className={`font-serif-display italic font-normal ${
                isDark
                  ? 'bg-gradient-to-r from-emerald-300 via-cyan-300 to-teal-200 bg-clip-text text-transparent'
                  : 'text-[#163020]'
              }`}
            >
              Client Messaging,
            </span>
            <br className="hidden sm:block" /> Powered by Real Insights
          </motion.h1>

          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.16}
            className={`mt-5 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed ${mutedText}`}
          >
            Import Excel contacts, design approved Meta templates, and launch 1-click WhatsApp
            broadcasts with automatic Normal SMS fallback — built for scale.
          </motion.p>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={0.24}
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link
              to="/register"
              className={`group inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-bold shadow-xl transition hover:-translate-y-0.5 ${
                isDark
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-emerald-500/20'
                  : 'bg-[#163020] hover:bg-[#1f422d] text-white shadow-emerald-950/15'
              }`}
            >
              Start 7-Day Free Trial
              <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
            </Link>
            <a
              href="#pricing"
              className={`inline-flex items-center gap-2 px-7 py-3.5 rounded-xl border text-sm font-semibold backdrop-blur-md transition hover:-translate-y-0.5 ${
                isDark
                  ? 'bg-white/5 hover:bg-white/10 border-white/15 text-white'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800 shadow-xs'
              }`}
            >
              Explore Pricing
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </motion.div>
        </div>

        {/* 3D Parallax Hero Stage */}
        <div className="relative z-10 max-w-6xl mx-auto mt-14 px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Floating Card */}
          <motion.div
            style={{ x: leftCardX }}
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.75, delay: 0.3 }}
            className="lg:col-span-4 order-2 lg:order-1"
          >
            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              className={`backdrop-blur-xl rounded-2xl border shadow-2xl p-5 space-y-4 max-w-sm mx-auto ${
                isDark ? 'bg-white/5 border-white/15' : 'bg-white/95 border-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className={`font-semibold ${headingText}`}>Channel Performance</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-500 text-[10px] font-semibold">
                  Live
                </span>
              </div>
              {[
                { name: 'WhatsApp Cloud', pct: '92%', stat: '18.4k Sent · 98% Read' },
                { name: 'Meta Templates', pct: '78%', stat: '9.2k Delivered · 44% CTR' },
                { name: 'Normal SMS Fallback', pct: '96%', stat: '2.1k Auto-Sent · 99% Reach' },
              ].map((ch, i) => (
                <div key={ch.name} className="space-y-1.5">
                  <div className={`flex items-center justify-between text-xs font-semibold ${headingText}`}>
                    <span>{ch.name}</span>
                    <span className="text-emerald-500">{ch.pct}</span>
                  </div>
                  <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-slate-100'}`}>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: ch.pct }}
                      transition={{ duration: 1.2, delay: 0.5 + i * 0.15 }}
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500"
                    />
                  </div>
                  <p className={`text-[11px] ${mutedText}`}>{ch.stat}</p>
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Center Phone Mockup */}
          <motion.div
            style={{ y: phoneY }}
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="lg:col-span-4 order-1 lg:order-2 flex justify-center"
          >
            <motion.div
              animate={{ y: [0, -12, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="relative w-[295px] sm:w-[315px] rounded-[40px] bg-gradient-to-b from-slate-700 to-slate-900 p-[3px] shadow-[0_25px_70px_rgba(16,185,129,0.25)]"
            >
              <div className={`rounded-[37px] overflow-hidden ${isDark ? 'bg-[#0B1120]' : 'bg-white'}`}>
                <div className="bg-gradient-to-r from-emerald-600 to-cyan-600 text-white pt-3 pb-4 px-4">
                  <div className="w-20 h-4 bg-black/40 rounded-full mx-auto mb-3" />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-emerald-100">Active Broadcast</p>
                      <p className="text-sm font-bold">WA Client Pro</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                      300+ Queue
                    </span>
                  </div>
                </div>

                <div className={`p-3.5 space-y-3 ${isDark ? 'bg-[#0F172A]' : 'bg-[#EFEAE2]'}`}>
                  <div
                    className={`rounded-2xl p-3 space-y-1.5 ${
                      isDark
                        ? 'bg-emerald-500/15 border border-emerald-400/30'
                        : 'bg-white shadow-xs'
                    }`}
                  >
                    <span className="inline-block px-2 py-0.5 rounded bg-amber-400/20 text-amber-500 text-[10px] font-semibold">
                      Limited-Time Offer
                    </span>
                    <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      Hello <strong>Rahul</strong>, enjoy 20% off your next order with code{' '}
                      <strong className="text-emerald-500">SAVE20</strong>!
                    </p>
                    <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400">
                      <span>12:18 PM</span>
                      <CheckCheck className="w-3.5 h-3.5 text-cyan-500" />
                    </div>
                  </div>

                  <div
                    className={`rounded-2xl p-3 grid grid-cols-3 gap-2 text-center ${
                      isDark ? 'bg-white/5 border border-white/10' : 'bg-white shadow-xs'
                    }`}
                  >
                    <div>
                      <p className={`text-xs font-bold ${headingText}`}>12.8K</p>
                      <p className="text-[10px] text-slate-400">Delivered</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-emerald-500">96%</p>
                      <p className="text-[10px] text-slate-400">Open Rate</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-cyan-500">1.9K</p>
                      <p className="text-[10px] text-slate-400">SMS Saved</p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* Right Floating Card */}
          <motion.div
            style={{ x: rightCardX }}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.75, delay: 0.35 }}
            className="lg:col-span-4 order-3"
          >
            <motion.div
              animate={{ y: [0, 10, 0] }}
              transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
              className={`backdrop-blur-xl rounded-2xl border shadow-2xl p-5 max-w-xs mx-auto space-y-4 ${
                isDark ? 'bg-white/5 border-white/15' : 'bg-white/95 border-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-xs font-bold ${headingText}`}>Delivery Insights</p>
                  <p className="text-[11px] text-slate-400">Real-time ratio</p>
                </div>
                <span className="px-2 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-500 text-[11px] font-semibold">
                  96.4%
                </span>
              </div>

              <div className="flex items-center justify-center py-1">
                <div className="relative w-32 h-32">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke={isDark ? '#1E293B' : '#E2E8F0'}
                      strokeWidth="12"
                    />
                    <motion.circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="12"
                      strokeLinecap="round"
                      initial={{ strokeDasharray: '0 239' }}
                      animate={{ strokeDasharray: '175 239' }}
                      transition={{ duration: 1.4, delay: 0.5 }}
                    />
                    <motion.circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="#06B6D4"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDashoffset="-178"
                      initial={{ strokeDasharray: '0 239' }}
                      animate={{ strokeDasharray: '45 239' }}
                      transition={{ duration: 1.4, delay: 0.7 }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`text-xl font-bold ${headingText}`}>96%</span>
                    <span className="text-[10px] text-slate-400">Reach</span>
                  </div>
                </div>
              </div>

              <div className={`flex items-center justify-between text-[11px] pt-1 ${mutedText}`}>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  WhatsApp 76%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  SMS 20%
                </span>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Infinite Marquee */}
      <section
        className={`border-y py-8 overflow-hidden ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200 bg-white'
        }`}
      >
        <p className="text-center text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">
          Trusted by 104+ Fast-Growing Businesses
        </p>
        <div className="relative flex overflow-hidden">
          <motion.div
            animate={{ x: ['0%', '-50%'] }}
            transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
            className="flex gap-4 shrink-0 pr-4"
          >
            {[...MARQUEE_BRANDS, ...MARQUEE_BRANDS].map((brand, i) => (
              <div
                key={`${brand}-${i}`}
                className={`px-7 py-3 rounded-xl border text-sm font-bold whitespace-nowrap ${cardSurface}`}
              >
                {brand}
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Interactive Industry Use-Cases (like LeminAI / Wati) */}
      <section id="use-cases" className="py-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-500">
              Built For Every Industry
            </span>
            <h2 className={`text-3xl sm:text-4xl font-bold ${headingText}`}>
              How Teams Use{' '}
              <span className="font-serif-display italic font-normal text-emerald-500">
                WA Client
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {USE_CASES.map((u) => {
              const active = u.id === activeUseCase;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setActiveUseCase(u.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500 shadow-md'
                      : `${cardSurface} hover:border-emerald-500/40`
                  }`}
                >
                  {u.label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentUseCase.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.25 }}
              className={`rounded-3xl border p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-center ${cardSurface}`}
            >
              <div className="space-y-3">
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold">
                  {currentUseCase.badge}
                </span>
                <h3 className={`text-xl font-bold ${headingText}`}>{currentUseCase.title}</h3>
                <p className={`text-sm leading-relaxed ${mutedText}`}>{currentUseCase.desc}</p>
              </div>
              <div className={`p-4 rounded-2xl border ${isDark ? 'bg-black/30 border-white/10' : 'bg-[#EFEAE2] border-slate-200'}`}>
                <div className={`p-3.5 rounded-xl text-xs leading-relaxed ${isDark ? 'bg-emerald-500/15 text-slate-200' : 'bg-white text-slate-800 shadow-xs'}`}>
                  {currentUseCase.sample}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Feature Bento Grid */}
      <section
        id="features"
        className={`py-20 px-4 sm:px-6 border-t ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-500">
              Platform Capabilities
            </span>
            <h2 className={`text-3xl sm:text-4xl font-bold ${headingText}`}>
              Everything you need for{' '}
              <span className="font-serif-display italic font-normal text-cyan-500">
                1-Click Campaigns
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: FileSpreadsheet,
                title: 'Excel (.xlsx) Import & Smart Export',
                desc: 'Upload .xlsx / .csv sheets with Name, Mobile Number & optional Email. Export Sent vs Not Sent separately.',
                iconBg: 'bg-emerald-500/15 text-emerald-500',
              },
              {
                icon: Send,
                title: '1-Click Send & 300+ Bulk Queue',
                desc: 'Send instant individual updates or queue 300+ bulk broadcasts safely with zero HTTP timeouts.',
                iconBg: 'bg-cyan-500/15 text-cyan-500',
              },
              {
                icon: FileCode2,
                title: 'Meta Template Builder + Preview',
                desc: 'Design templates with Image/Video/Document headers, countdown offers, variables & interactive CTA buttons.',
                iconBg: 'bg-indigo-500/15 text-indigo-500',
              },
              {
                icon: Smartphone,
                title: 'Normal SMS Auto-Fallback',
                desc: 'Automatically send via Fast2SMS or Twilio whenever a contact is unreachable on WhatsApp.',
                iconBg: 'bg-amber-500/15 text-amber-500',
              },
              {
                icon: BarChart3,
                title: 'Real-Time Credits & Daily Limits',
                desc: 'Monitor remaining message credits, daily send limits, and delivery rates in real time.',
                iconBg: 'bg-rose-500/15 text-rose-500',
              },
              {
                icon: ShieldCheck,
                title: 'Managed Master API',
                desc: 'Zero developer setup required. Start sending on our managed infrastructure right after signup.',
                iconBg: 'bg-teal-500/15 text-teal-500',
              },
            ].map((feat, i) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06 }}
                  whileHover={{ y: -6, scale: 1.01 }}
                  className={`rounded-2xl border p-6 space-y-3 transition duration-300 ${cardSurface} hover:border-emerald-500/50`}
                >
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${feat.iconBg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className={`text-base font-bold ${headingText}`}>{feat.title}</h3>
                  <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{feat.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Comparison Table (WA Client vs Other Tools) */}
      <section id="compare" className="py-20 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-500">
              Why Choose Us
            </span>
            <h2 className={`text-3xl font-bold ${headingText}`}>
              WA Client vs Expensive Platforms
            </h2>
          </div>

          <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
            <table className="w-full text-sm text-left">
              <thead className={isDark ? 'bg-white/5 text-xs text-slate-400 uppercase' : 'bg-slate-50 text-xs text-slate-500 uppercase'}>
                <tr>
                  <th className="px-5 py-4">Feature</th>
                  <th className="px-5 py-4 text-emerald-500">WA Client</th>
                  <th className="px-5 py-4">Other Tools</th>
                </tr>
              </thead>
              <tbody className={isDark ? 'divide-y divide-white/10' : 'divide-y divide-slate-100'}>
                {[
                  ['7-Day Free Trial (No Card)', true, false],
                  ['1-Click Excel (.xlsx) Sent / Not Sent Export', true, false],
                  ['Normal SMS Auto-Fallback Built-In', true, false],
                  ['300+ Background Queue Broadcasts', true, true],
                  ['Meta Template Builder with Live Preview', true, true],
                ].map(([label, us, them]) => (
                  <tr key={label}>
                    <td className="px-5 py-3.5 text-xs sm:text-sm font-medium">{label}</td>
                    <td className="px-5 py-3.5">
                      {us ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-500" />
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {them ? (
                        <CheckCircle2 className="w-5 h-5 text-slate-400" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-500/70" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Animated Monthly / Yearly Pricing Section */}
      <section
        id="pricing"
        className={`py-20 px-4 sm:px-6 border-t ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-semibold">
              <Clock className="w-3.5 h-3.5" />
              7-Day Free Trial Included
            </span>
            <h2 className={`text-3xl sm:text-4xl font-bold ${headingText}`}>
              Transparent{' '}
              <span className="font-serif-display italic font-normal text-emerald-500">
                Pricing Plans
              </span>
            </h2>
            <p className={`text-sm ${mutedText}`}>
              Upgrade anytime with instant Razorpay activation.
            </p>
          </div>

          <div className="flex justify-center">
            <div className={`inline-flex items-center border rounded-2xl p-1.5 ${cardSurface}`}>
              {['monthly', 'yearly'].map((cycle) => {
                const active = billingCycle === cycle;
                return (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setBillingCycle(cycle)}
                    className={`relative px-7 py-2 text-xs font-semibold rounded-xl transition cursor-pointer ${
                      active
                        ? isDark
                          ? 'text-slate-950'
                          : 'text-white'
                        : mutedText
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="landingPricingPill"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className={`absolute inset-0 rounded-xl ${
                          isDark
                            ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                            : 'bg-[#163020]'
                        }`}
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5 capitalize">
                      {cycle}
                      {cycle === 'yearly' && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            active
                              ? 'bg-black/15'
                              : 'bg-emerald-500/20 text-emerald-500'
                          }`}
                        >
                          -20%
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {plans.map((plan, idx) => {
              const isPopular = idx === 1;
              const yearlyTotal = plan.yearly_price_inr ?? Math.round(plan.price_inr * 12 * 0.8);
              const displayPrice = isYearly ? yearlyTotal : plan.price_inr;
              const displayCredits = isYearly ? plan.total_credits * 12 : plan.total_credits;

              return (
                <motion.div
                  key={plan.id || plan.name}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.08 }}
                  whileHover={{ y: -8 }}
                  className={`rounded-3xl p-7 flex flex-col justify-between border transition ${
                    isPopular
                      ? isDark
                        ? 'bg-gradient-to-b from-emerald-500/15 to-cyan-500/10 border-emerald-400/50 shadow-2xl'
                        : 'bg-[#163020] text-white border-[#163020] shadow-xl'
                      : cardSurface
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold">{plan.name}</h3>
                      <div className="flex items-center gap-1.5">
                        {plan.has_calling && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-400/20 text-sky-400">
                            Calling CRM
                          </span>
                        )}
                        {isPopular && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/20 text-emerald-300">
                            Most Popular
                          </span>
                        )}
                      </div>
                    </div>
                    <p className={`text-xs ${isPopular && !isDark ? 'text-emerald-100/80' : mutedText}`}>
                      {plan.description}
                    </p>

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={billingCycle}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                      >
                        <span className="text-4xl font-extrabold">
                          ₹{displayPrice.toLocaleString()}
                        </span>
                        <span className="text-xs opacity-70 ml-1">
                          / {isYearly ? 'year' : `${plan.duration_days} days`}
                        </span>
                      </motion.div>
                    </AnimatePresence>

                    <div
                      className={`grid grid-cols-2 gap-2 p-3 rounded-xl text-xs ${
                        isPopular && !isDark
                          ? 'bg-white/10'
                          : isDark
                            ? 'bg-white/5 border border-white/10'
                            : 'bg-slate-50 border border-slate-200'
                      }`}
                    >
                      <div>
                        <p className="text-[11px] opacity-70">Credits</p>
                        <p className="font-bold">{displayCredits.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-[11px] opacity-70">Daily Limit</p>
                        <p className="font-bold">{plan.daily_limit}/day</p>
                      </div>
                    </div>

                    <ul className="space-y-2.5 text-xs">
                      {(plan.features || []).map((f, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to="/register"
                    className={`mt-7 w-full py-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition ${
                      isPopular
                        ? isDark
                          ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950'
                          : 'bg-white text-[#163020]'
                        : isDark
                          ? 'bg-white/10 text-white hover:bg-white/20'
                          : 'bg-[#163020] text-white hover:bg-[#1f422d]'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    Start Free Trial &amp; Upgrade
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-10">
          <h2 className={`text-2xl sm:text-3xl font-bold text-center ${headingText}`}>
            Loved by Growing Businesses
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {TESTIMONIALS.map((t, i) => (
              <motion.div
                key={t.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className={`rounded-2xl border p-6 space-y-4 ${cardSurface}`}
              >
                <div className="flex gap-1 text-amber-400">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div>
                  <p className={`text-xs font-bold ${headingText}`}>{t.name}</p>
                  <p className="text-[11px] text-slate-400">{t.role}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-12 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <h2 className={`text-2xl sm:text-3xl font-bold text-center ${headingText}`}>
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => (
              <div key={item.q} className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className={`w-full px-5 py-4 flex items-center justify-between text-left text-sm font-semibold cursor-pointer ${headingText}`}
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {openFaq === idx && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className={`px-5 pb-4 text-xs sm:text-sm leading-relaxed overflow-hidden ${mutedText}`}
                    >
                      {item.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-14 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-br from-[#163020] via-emerald-900 to-slate-900 text-white p-8 sm:p-12 text-center space-y-5 shadow-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-emerald-300">
            <Zap className="w-3.5 h-3.5" />
            Ready in 60 Seconds
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold">Start Your 7-Day Free Trial Today</h2>
          <p className="text-sm text-emerald-100/80 max-w-xl mx-auto">
            Upload your Excel sheet, connect with customers on WhatsApp &amp; SMS, and scale your
            business effortlessly.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-bold text-sm"
            >
              Create Free Account
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/20 text-white font-semibold text-sm hover:bg-white/10 transition"
            >
              Login to Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={`border-t py-8 px-4 sm:px-6 ${isDark ? 'border-white/10' : 'border-slate-200 bg-white'}`}>
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-500" />
            <span className={`font-bold ${headingText}`}>WA Client</span>
            <span>· WhatsApp &amp; SMS SaaS</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#features" className="hover:text-emerald-500">
              Features
            </a>
            <a href="#pricing" className="hover:text-emerald-500">
              Pricing
            </a>
            <Link to="/login" className="hover:text-emerald-500">
              Login
            </Link>
            <Link to="/register" className="hover:text-emerald-500">
              Free Trial
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
