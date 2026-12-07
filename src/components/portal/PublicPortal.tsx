'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Menu,
  X,
  ArrowRight,
  BookOpen,
  Megaphone,
  UserPlus,
  CheckCircle2,
  Download,
  ExternalLink,
  Search,
  ShieldCheck,
  Send,
  FileText,
  Calendar,
  Sparkles,
  Scale,
  Users,
  TrendingUp,
  Handshake,
  Landmark,
  Sun,
  Moon,
  Compass,
} from 'lucide-react';
import { normalizeEthiopianPhone } from '@/lib/phone';
import {
  EXACT_DEPARTMENTS,
  type Announcement,
  type EducationalResource,
} from '@/lib/types';

function TelegramIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

function FacebookIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.12 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.19 2.24.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.77l-.44 2.89h-2.33v6.99C18.34 21.12 22 16.99 22 12z" />
    </svg>
  );
}

interface PublicPortalProps {
  initialAnnouncements: Announcement[];
  initialResources: EducationalResource[];
  telegramUrl: string;
  facebookUrl: string;
}

export function PublicPortal({
  initialAnnouncements,
  initialResources,
  telegramUrl,
  facebookUrl,
}: PublicPortalProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const [annCategory, setAnnCategory] = useState('ALL');
  const [annSearch, setAnnSearch] = useState('');

  const [resCategory, setResCategory] = useState('ALL');
  const [resSearch, setResSearch] = useState('');
  const [previewPdf, setPreviewPdf] = useState<EducationalResource | null>(null);

  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState<string>('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [telegramUsername, setTelegramUsername] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmationMsg, setConfirmationMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('ju-pp-theme');
      const prefersDark =
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = saved ? saved === 'dark' : prefersDark;
      setDarkMode(isDark);
      document.documentElement.classList.toggle('dark', isDark);
    } catch {
      // Ignore storage errors
    }
  }, []);

  function toggleTheme() {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('ju-pp-theme', next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  const phonePreview = useMemo(() => {
    if (!phone.trim()) return null;
    return normalizeEthiopianPhone(phone);
  }, [phone]);

  const announcementCategories = useMemo(() => {
    const set = new Set(initialAnnouncements.map((a) => a.category));
    return ['ALL', ...Array.from(set)];
  }, [initialAnnouncements]);

  const filteredAnnouncements = useMemo(() => {
    const q = annSearch.trim().toLowerCase();
    return initialAnnouncements.filter((a) => {
      if (annCategory !== 'ALL' && a.category !== annCategory) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [initialAnnouncements, annCategory, annSearch]);

  const resourceCategories = useMemo(() => {
    const set = new Set(initialResources.map((r) => r.category));
    return ['ALL', ...Array.from(set)];
  }, [initialResources]);

  const filteredResources = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return initialResources.filter((r) => {
      if (resCategory !== 'ALL' && r.category !== resCategory) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [initialResources, resCategory, resSearch]);

  async function handleMembershipSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError(null);

    const errors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      errors.full_name = 'Full name must be at least 2 characters.';
    }
    if (!department) {
      errors.department = 'Please select your department.';
    }
    const phoneCheck = normalizeEthiopianPhone(phone);
    if (!phoneCheck.valid) {
      errors.phone = phoneCheck.error;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!consentGiven) {
      errors.consent_given =
        'You must confirm voluntary membership consent before submitting.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/membership', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          department,
          phone: phone.trim(),
          email: email.trim(),
          telegram_username: telegramUsername.trim(),
          consent_given: consentGiven,
          website: websiteHoneypot,
        }),
      });

      const data = await res.json();
      setSubmitting(false);

      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setSubmitError(data.error || 'Submission failed. Please try again.');
        return;
      }

      setConfirmationMsg(
        data.message ||
          'Your membership request has been received and is awaiting administrative review.'
      );
      setFullName('');
      setDepartment('');
      setPhone('');
      setEmail('');
      setTelegramUsername('');
      setConsentGiven(false);
    } catch {
      setSubmitting(false);
      setSubmitError('Network error. Please check your connection and retry.');
    }
  }

  const navLinks = [
    { href: '#home', label: 'Home' },
    { href: '#about', label: 'About' },
    { href: '#vision-mission', label: 'Vision' },
    { href: '#philosophy', label: 'Medemer' },
    { href: '#announcements', label: 'Announcements' },
    { href: '#resources', label: 'Resources' },
    { href: '#contact', label: 'Contact' },
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">
      <div
        className="h-1 w-full bg-gradient-to-r from-emerald-700 via-amber-500 to-sky-600"
        aria-hidden="true"
      />

      {/* Responsive Sticky Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition-colors dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 lg:px-8">
          <a href="#home" className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <img
              src="/images/prosperity-logo.png"
              alt="Ethiopian Prosperity Party Circular Emblem"
              className="h-9 w-9 shrink-0 rounded-full border border-slate-200 bg-white object-contain p-0.5 shadow-sm dark:border-slate-700 sm:h-11 sm:w-11"
            />
            <div className="min-w-0">
              <span className="block truncate text-xs font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
                JU Students Prosperity Party
              </span>
              <span className="hidden truncate text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:block">
                ብልጽግና ፓርቲ • Paartii Badhaadhiinaa
              </span>
            </div>
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-6 text-[13px] font-semibold text-slate-600 dark:text-slate-300 lg:flex"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="group relative whitespace-nowrap py-1 transition-colors hover:text-emerald-700 dark:hover:text-emerald-400"
              >
                {link.label}
                <span className="absolute -bottom-0.5 left-0 h-0.5 w-0 bg-emerald-600 transition-all duration-200 group-hover:w-full dark:bg-emerald-400" />
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                darkMode ? 'Switch to light mode' : 'Switch to dark mode'
              }
              className="rounded-xl border border-slate-200 bg-slate-50 p-1.5 text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800 sm:p-2"
            >
              {darkMode ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <a
              href="#membership"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 sm:px-4 sm:py-2 sm:text-sm"
            >
              <UserPlus className="h-4 w-4" />
              <span className="hidden sm:inline">Membership Request</span>
              <span className="sm:hidden">Join</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-xl border border-slate-200 p-1.5 text-slate-600 dark:border-slate-700 dark:text-slate-300 sm:p-2 lg:hidden"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="border-t border-slate-100 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950 lg:hidden"
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50 dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  {link.label}
                </a>
              ))}
              <a
                href="#membership"
                onClick={() => setMobileMenuOpen(false)}
                className="col-span-2 rounded-xl bg-emerald-50 px-3 py-2 text-center text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 sm:col-span-3"
              >
                Membership Request
              </a>
            </div>
          </nav>
        )}
      </header>

      {/* Deep Emerald & Charcoal Hero Section */}
      <section
        id="home"
        className="relative overflow-hidden border-b border-slate-800 bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-20 opacity-[0.06]"
        >
          <img
            src="/images/prosperity-logo.png"
            alt=""
            className="h-[480px] w-[480px] rounded-full object-contain"
          />
        </div>

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="space-y-5 lg:col-span-8"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Student Civic &amp; Academic Community • Jimma Campus Chapter
            </span>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              JU Students Prosperity Party
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              An independent student civic organization engaging Jimma-area
              university students around the Prosperity Party&apos;s{' '}
              <strong className="text-white">መደመር (Medemer)</strong> philosophy,
              shared economic development, national unity, and educational
              resource sharing.
            </p>

            <p className="max-w-2xl text-xs leading-relaxed text-slate-300">
              Note: This portal is operated by a student organization and does
              not represent an official administrative office or endorsed body
              of Jimma University.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#about"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
              >
                Explore More
                <ArrowRight className="h-4 w-4" />
              </a>

              <a
                href="#membership"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-400"
              >
                <UserPlus className="h-4 w-4" />
                Membership Request
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
            className="lg:col-span-4"
          >
            <div className="rounded-3xl border border-white/15 bg-white/10 p-6 text-center backdrop-blur-md">
              <img
                src="/images/prosperity-logo.png"
                alt="Prosperity Party Circular Emblem"
                className="mx-auto h-40 w-40 rounded-full border-4 border-white/90 bg-white object-contain p-1 shadow-xl"
              />
              <p className="mt-4 text-sm font-bold text-white">
                Paartii Badhaadhiinaa • Prosperity Party
              </p>
              <p className="mt-1 text-xs text-slate-300">
                Circular Party Emblem — Two hands supporting three diverse
                figures beneath rising sun rays.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* About the Party & Rich Logo Meaning Breakdown */}
      <section
        id="about"
        className="border-b border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          {/* History Intro */}
          <div className="max-w-4xl space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              About the Party &amp; Symbolism
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Establishment &amp; Meaning of the Official Emblem
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
              The <strong>Prosperity Party</strong> (ብልጽግና ፓርቲ /{' '}
              <em>Paartii Badhaadhiinaa</em>) was established on{' '}
              <strong>December 1, 2019</strong> and recognized by the National
              Electoral Board of Ethiopia (NEBE) as a unified countrywide
              successor to the EPRDF, uniting eight political organizations
              (ADP, ODP, SEPDM, ANDP, BGPDUF, ESPDP, GPDM, and HNL).
            </p>
          </div>

          {/* Emblem Showcase + 4-Pillar Meaning Grid */}
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            <div className="flex flex-col items-center justify-between rounded-3xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-8 text-center shadow-sm dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 lg:col-span-4">
              <div className="flex flex-col items-center">
                <img
                  src="/images/prosperity-logo.png"
                  alt="Prosperity Party Circular Emblem"
                  className="h-48 w-48 rounded-full border-4 border-amber-400/50 bg-white object-contain p-1.5 shadow-lg"
                />
                <h3 className="mt-5 text-lg font-bold text-slate-900 dark:text-white">
                  Circular Party Emblem
                </h3>
                <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  ብልጽግና ፓርቲ • Paartii Badhaadhiinaa
                </p>
                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Every shape and color in the circular emblem conveys a core
                  principle of shared stewardship, equal dignity, and collective
                  hope.
                </p>
              </div>

              <div className="mt-6 w-full rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-left text-[11px] leading-relaxed text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <strong>Symbol Distinction:</strong> This circular emblem is the
                party&apos;s organizational identity, distinct from the
                sheaf-of-wheat electoral ballot symbol reported in 2026.
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-6 transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                  <Handshake className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  1. Two Supporting Hands
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  The two open hands cradling the center represent{' '}
                  <strong>collective stewardship, mutual care, and unity</strong>
                  —showing that national progress and campus harmony are held up
                  together by shared responsibility rather than one group alone.
                </p>
              </div>

              <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-6 transition hover:-translate-y-0.5 hover:shadow-md dark:border-sky-900/50 dark:bg-sky-950/20">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-600 text-white">
                  <Users className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  2. Three Colored Figures (Blue, Yellow &amp; Pink)
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Standing side-by-side with arms raised, the three distinct
                  figures symbolize <strong>equality in diversity</strong>—all
                  Ethiopian nations, communities, women, men, and youth
                  participating with equal voice and dignity.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-6 transition hover:-translate-y-0.5 hover:shadow-md dark:border-amber-900/50 dark:bg-amber-950/20">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
                  <Sun className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  3. Radiant Golden Sun Rays
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  The golden rays shining outward from behind the figures
                  represent <strong>hope, enlightenment, and knowledge</strong>
                  —a forward-looking vision where education, innovation, and
                  open dialogue illuminate a prosperous future.
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 transition hover:-translate-y-0.5 hover:shadow-md dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
                  <Compass className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  4. Gold-to-Blue Circular Ring
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  The continuous outer circle unifies the emblem—blending warm
                  gold (prosperity and aspiration) with deep blue (peace,
                  stability, and democratic depth) into a single unbroken{' '}
                  <strong>Medemer</strong> horizon.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section
        id="vision-mission"
        className="border-b border-slate-200 bg-slate-50 py-16 dark:border-slate-800 dark:bg-slate-900/50"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Published Direction
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Vision, Mission &amp; Organizational Values
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Attributed to official Prosperity Party publications (Addis Ababa
              Prosperity Party Office).
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                badge: 'Vision',
                color:
                  'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
                quote:
                  '"Establishing a strong government, promoting democracy and close ties to enable the development of the people."',
              },
              {
                badge: 'Mission',
                color:
                  'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                quote:
                  '"To maintain law and order and promote modesty in order to strengthen our democracy through the integrity of our people."',
              },
              {
                badge: 'Core Values',
                color:
                  'bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
                quote:
                  '"Dignity for citizens and communities: truth, friendship, trust, and tolerance."',
              },
            ].map((card) => (
              <div
                key={card.badge}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <span
                  className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${card.color}`}
                >
                  {card.badge}
                </span>
                <p className="mt-4 text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-200">
                  {card.quote}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Medemer Philosophy & Objectives */}
      <section
        id="philosophy"
        className="border-b border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-6">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Party Philosophy
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                መደመር (Medemer) — Cooperation, Synergy &amp; Shared Development
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                <strong>መደመር (Medemer)</strong> is an Ethiopian political and
                social philosophy meaning <em>&ldquo;synergy&rdquo;</em> or{' '}
                <em>&ldquo;coming together.&rdquo;</em> Rather than zero-sum
                exclusion, Medemer emphasizes building upon positive
                foundations, pooling collective contributions, and resolving
                differences through dialogue.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
              {[
                {
                  title: 'Cooperation & Synergy',
                  desc: 'Combining diverse skills and regional strengths for outcomes greater than isolated effort.',
                },
                {
                  title: 'Collective Contribution',
                  desc: 'Inviting students, youth, and professionals to contribute constructively to national progress.',
                },
                {
                  title: 'Inclusion & Dignity',
                  desc: 'Upholding mutual respect across ethnic, cultural, and regional backgrounds.',
                },
                {
                  title: 'Shared Development',
                  desc: 'Linking democratic participation with broad-based economic opportunity.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5 transition hover:-translate-y-0.5 dark:border-emerald-900/60 dark:bg-emerald-950/30"
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Stated Program Goals
              </span>
              <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                Published Party Objectives
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Policy objectives published by the party (distinct from
                independently verified program outcomes).
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: TrendingUp,
                  title: 'Economic Development',
                  desc: 'Fostering domestic and foreign investment, job creation, poverty reduction, and sustainable growth.',
                },
                {
                  icon: Users,
                  title: 'National Unity & Identity',
                  desc: 'Cultivating shared national identity and social cohesion across Ethiopia’s diverse communities.',
                },
                {
                  icon: Landmark,
                  title: 'Good Governance',
                  desc: 'Strengthening institutional accountability, transparency, and effective public service delivery.',
                },
                {
                  icon: Scale,
                  title: 'Social Justice',
                  desc: 'Expanding equitable access to education, healthcare, and essential public services.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Democracy & Human Rights',
                  desc: 'Supporting democratic institutions, civic participation, and protection of constitutional rights.',
                },
                {
                  icon: Handshake,
                  title: 'Regional Integration',
                  desc: 'Advancing diplomatic cooperation and economic integration with neighboring African nations.',
                },
              ].map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h4 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                    {title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Announcements & News */}
      <section
        id="announcements"
        className="border-b border-slate-200 bg-slate-50 py-16 dark:border-slate-800 dark:bg-slate-900/50"
      >
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <Megaphone className="h-3.5 w-3.5" />
                Live Feed
              </span>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Announcements &amp; News
              </h2>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={annSearch}
                onChange={(e) => setAnnSearch(e.target.value)}
                placeholder="Search announcements..."
                aria-label="Search announcements"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {announcementCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setAnnCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  annCategory === cat
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat === 'ALL' ? `All (${initialAnnouncements.length})` : cat}
              </button>
            ))}
          </div>

          {filteredAnnouncements.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                No published announcements are available yet. Published updates
                from the administrator CMS will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredAnnouncements.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        loading="lazy"
                        className="h-44 w-full object-cover"
                      />
                    )}
                    <div className="p-6">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          {item.category}
                        </span>
                        <time className="inline-flex items-center gap-1 text-slate-400">
                          <Calendar className="h-3.5 w-3.5" />
                          {new Date(
                            item.published_at || item.created_at
                          ).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </time>
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-6 py-4 dark:border-slate-800">
                    <Link
                      href={`/announcements/${item.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 dark:text-emerald-400"
                    >
                      Read More
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    {item.attachment_url && (
                      <a
                        href={item.attachment_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-emerald-700 dark:text-slate-300"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Attachment
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Educational Resources */}
      <section
        id="resources"
        className="border-b border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <BookOpen className="h-3.5 w-3.5" />
                PDF Library
              </span>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Educational Resources
              </h2>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={resSearch}
                onChange={(e) => setResSearch(e.target.value)}
                placeholder="Search educational PDFs..."
                aria-label="Search educational resources"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {resourceCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setResCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  resCategory === cat
                    ? 'bg-slate-900 text-white dark:bg-emerald-700'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {cat === 'ALL' ? `All (${initialResources.length})` : cat}
              </button>
            ))}
          </div>

          {filteredResources.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                No published educational PDFs are available yet. Approved study
                guides uploaded by administrators will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredResources.map((res) => (
                <article
                  key={res.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        {res.category}
                      </span>
                      <time className="text-slate-400">
                        {new Date(
                          res.published_at || res.created_at
                        ).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </time>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                      {res.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {res.description}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setPreviewPdf(res)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <FileText className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      Preview PDF
                    </button>
                    <a
                      href={res.pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={res.pdf_filename}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Voluntary Membership Request Form */}
      <section
        id="membership"
        className="border-b border-slate-200 bg-slate-50 py-16 dark:border-slate-800 dark:bg-slate-900/50"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Voluntary Participation
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Membership Request
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Membership in the JU Students Prosperity Party is completely
              voluntary. Submitting this form records a pending application for
              administrative review—no public member directory is ever exposed.
            </p>
            <div className="rounded-2xl border border-emerald-200 bg-white p-5 text-xs leading-relaxed text-slate-600 shadow-sm dark:border-emerald-900/60 dark:bg-slate-900 dark:text-slate-300">
              <p className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                Privacy &amp; Data Protection Notice
              </p>
              <p className="mt-2">
                Your name, department, phone number, and email are treated as
                sensitive personal information, protected by database Row Level
                Security, and used solely for membership verification and
                opt-in announcements.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
              {confirmationMsg ? (
                <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <div>
                      <h3 className="text-base font-bold">Request Submitted</h3>
                      <p className="mt-1 text-sm leading-relaxed">
                        {confirmationMsg}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmationMsg(null)}
                    className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/60 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-300"
                  >
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleMembershipSubmit}
                  className="space-y-4"
                  noValidate
                >
                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="website-hp">Website</label>
                    <input
                      id="website-hp"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={websiteHoneypot}
                      onChange={(e) => setWebsiteHoneypot(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="member-full-name"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                      >
                        Full Name
                      </label>
                      <input
                        id="member-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Selamawit Tadesse"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      {fieldErrors.full_name && (
                        <p className="mt-1 text-xs text-rose-600">
                          {fieldErrors.full_name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="member-department"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                      >
                        Department
                      </label>
                      <select
                        id="member-department"
                        required
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="">Select your department...</option>
                        {EXACT_DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.department && (
                        <p className="mt-1 text-xs text-rose-600">
                          {fieldErrors.department}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="member-phone"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                      >
                        Phone Number
                      </label>
                      <input
                        id="member-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="09XXXXXXXX or 07XXXXXXXX"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      {phonePreview && phonePreview.valid && (
                        <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Normalized: {phonePreview.normalized} (
                          {phonePreview.carrier})
                        </p>
                      )}
                      {fieldErrors.phone && (
                        <p className="mt-1 text-xs text-rose-600">
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="member-email"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                      >
                        Email Address
                      </label>
                      <input
                        id="member-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="student@example.com"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      {fieldErrors.email && (
                        <p className="mt-1 text-xs text-rose-600">
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="member-telegram"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                    >
                      Telegram Username (Optional)
                    </label>
                    <input
                      id="member-telegram"
                      type="text"
                      value={telegramUsername}
                      onChange={(e) => setTelegramUsername(e.target.value)}
                      placeholder="@selam_ju"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    {fieldErrors.telegram_username && (
                      <p className="mt-1 text-xs text-rose-600">
                        {fieldErrors.telegram_username}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
                    <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={consentGiven}
                        onChange={(e) => setConsentGiven(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <span>
                        I confirm that this membership request is{' '}
                        <strong>voluntary</strong>, and I consent to the JU
                        Students Prosperity Party storing my contact details
                        solely for membership review and authorized
                        organizational communications.
                      </span>
                    </label>
                    {fieldErrors.consent_given && (
                      <p className="mt-1.5 text-xs text-rose-600">
                        {fieldErrors.consent_given}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {submitting
                      ? 'Submitting Request...'
                      : 'Submit Membership Request'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Official Channels with Telegram & Facebook Brand Icons */}
      <section id="contact" className="bg-white py-16 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Verified References &amp; Channels
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Contact &amp; Official Channels
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Connect with official Prosperity Party publications and join our
                verified community channels on Telegram and Facebook for timely
                updates.
              </p>


            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-sky-50/60 p-6 transition hover:-translate-y-0.5 hover:shadow-sm dark:border-sky-900/60 dark:bg-sky-950/30"
              >
                <div>
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500 text-white shadow-sm">
                    <TelegramIcon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                    Join Telegram Channel
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Receive instant student announcements, meeting notices, and
                    study PDF alerts on Telegram.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sky-700 dark:text-sky-400">
                  Open Telegram <ExternalLink className="h-3.5 w-3.5" />
                </span>
              </a>

              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between rounded-2xl border border-blue-200 bg-blue-50/60 p-6 transition hover:-translate-y-0.5 hover:shadow-sm dark:border-blue-900/60 dark:bg-blue-950/30"
              >
                <div>
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                    <FacebookIcon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                    Follow on Facebook
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Follow official party updates, public dialogues, and
                    community highlights on Facebook.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-700 dark:text-blue-400">
                  Open Facebook <ExternalLink className="h-3.5 w-3.5" />
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/prosperity-logo.png"
              alt="Prosperity Party Emblem"
              className="h-7 w-7 rounded-full border border-slate-200 bg-white object-contain dark:border-slate-700"
            />
            <span>
              © {new Date().getFullYear()} JU Students Prosperity Party.
              Independent Student Organization Portal.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Telegram Channel"
              className="inline-flex items-center gap-1.5 text-sky-600 hover:text-sky-700 dark:text-sky-400"
            >
              <TelegramIcon className="h-4 w-4" />
              Telegram
            </a>
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook Page"
              className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              <FacebookIcon className="h-4 w-4" />
              Facebook
            </a>
          </div>
        </div>
      </footer>

      {previewPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {previewPdf.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {previewPdf.pdf_filename}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewPdf.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={previewPdf.pdf_filename}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewPdf(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Close PDF preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <iframe
              src={previewPdf.pdf_url}
              title={previewPdf.title}
              className="h-full w-full flex-1 bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
}
