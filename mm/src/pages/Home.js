// mm/src/pages/home.js
// Landing page rendered at / in App.js.
// Hero + How It Works + Features + live-format showcase + pricing teaser + closing CTA.
// Every CTA routes to /workflow/start, matching the original page's behavior.
// Section ids (#how, #features, #pricing) match App.js's navbar anchor links,
// which previously had nothing on the page to scroll to.
import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, Wand2, Rocket, ShieldCheck, Ruler, Image as ImageIcon,
  Type, FileCheck2, Eye, CheckCircle2, ArrowRight, Star,
} from 'lucide-react';

const TRUST_STATS = [
  { value: '10,000+', label: 'Authors formatted' },
  { value: '99.5%', label: 'Platform acceptance rate' },
  { value: '10 min', label: 'Average turnaround' },
  { value: '4.9/5', label: 'Average rating' },
];

const STEPS = [
  {
    icon: Upload,
    title: 'Upload your manuscript',
    desc: 'Drop in a DOCX, PDF, TXT, or MD file. No special formatting or templates required to get started.',
  },
  {
    icon: Wand2,
    title: 'AI formats everything',
    desc: 'Margins, fonts, trim size, images, front matter, and a generated table of contents — all resolved against real Amazon KDP rules.',
  },
  {
    icon: Rocket,
    title: 'Preview, then publish',
    desc: 'See the exact finished book before you download it, then export a print-ready file for KDP, IngramSpark, or Apple Books.',
  },
];

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Amazon KDP-Compliant',
    desc: 'Margins, bleed, and trim sizes are resolved against KDP’s actual page-count-based rules, not guesswork.',
  },
  {
    icon: Ruler,
    title: 'Precise Trim & Margins',
    desc: 'Every trim size KDP offers, with gutter margins that automatically scale to your book’s page count.',
  },
  {
    icon: ImageIcon,
    title: 'Image & Resolution Checks',
    desc: 'Embedded images are checked against KDP’s 300 DPI print requirement before you ever submit.',
  },
  {
    icon: Type,
    title: 'Professional Typography',
    desc: 'Justified body text, correct paragraph indentation, and serif/sans/hybrid font pairings built for print.',
  },
  {
    icon: FileCheck2,
    title: 'Auto Front Matter',
    desc: 'Half-title, title page, copyright page, and a generated table of contents — assembled in the right order automatically.',
  },
  {
    icon: Eye,
    title: 'True Live Preview',
    desc: 'What you preview is exactly what gets exported — the same formatting engine powers both.',
  },
];

const PACKAGES = [
  { id: 'basic', title: 'Basic', price: 49, desc: 'Essential files to self-publish', featured: false },
  { id: 'standard', title: 'Standard', price: 99, desc: 'The complete publishing toolkit', featured: true },
  { id: 'premium', title: 'Premium', price: 199, desc: 'Full professional publishing suite', featured: false },
];

// Small checkmark bullet used in the hero's trust row.
const Badge = ({ text }) => (
  <div className="flex items-center gap-2 text-slate-200/90 text-sm">
    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/50 shrink-0">
      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
    </span>
    <span>{text}</span>
  </div>
);

// Stylized "book spread" visual used in the hero — built entirely from CSS,
// mirroring the real formatting engine's output (serif body, justified text,
// proper first-paragraph/indent rules) rather than a stock photo.
const BookMockup = () => (
  <div className="relative mx-auto w-full max-w-sm">
    <div className="absolute inset-0 translate-x-5 translate-y-5 rotate-6 rounded-2xl bg-white/10 backdrop-blur border border-white/10" />
    <div className="absolute inset-0 translate-x-2.5 translate-y-2.5 rotate-3 rounded-2xl bg-white/20 backdrop-blur border border-white/10" />

    <div className="relative rounded-2xl bg-white shadow-2xl shadow-black/40 p-7 -rotate-2">
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400 mb-1">
        Chapter One
      </div>
      <div className="font-serif text-2xl font-bold text-slate-900 mb-4">The Beginning</div>

      <p className="font-serif text-[13px] leading-relaxed text-slate-700 text-justify">
        In the quiet town of Millbrook, autumn leaves danced through cobblestone
        streets as something remarkable was about to unfold.
      </p>
      <p className="font-serif text-[13px] leading-relaxed text-slate-700 text-justify mt-3 indent-5">
        Margaret closed her weathered journal, its pages filled with decades of
        dreams — today marked a new chapter, not just in her writing.
      </p>
      <p className="font-serif text-[13px] leading-relaxed text-slate-700 text-justify mt-3 indent-5">
        &ldquo;Every story begins with a single word,&rdquo; she whispered.
      </p>

      <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
        <span>6&quot; × 9&quot; Trade Paperback</span>
        <span>12</span>
      </div>
    </div>

    <div className="absolute -right-4 -top-4 bg-emerald-500 text-white text-xs font-semibold pl-2.5 pr-3 py-2 rounded-full shadow-lg flex items-center gap-1.5">
      <CheckCircle2 className="w-3.5 h-3.5" /> KDP Ready
    </div>
  </div>
);

const Home = () => {
  const nav = useNavigate();
  const goToWorkflow = () => nav('/workflow/start');

  return (
    <div className="bg-white">
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950">
        {/* decorative glow blobs */}
        <div className="pointer-events-none absolute -top-32 -left-24 w-96 h-96 bg-blue-600/30 rounded-full blur-3xl" />
        <div className="pointer-events-none absolute top-1/3 -right-24 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 py-20 md:py-28 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-blue-200">
              <Star className="w-3.5 h-3.5 fill-blue-300 text-blue-300" />
              AI-powered, KDP-rule-accurate formatting
            </div>

            <h1 className="mt-6 text-4xl md:text-5xl lg:text-6xl font-extrabold leading-[1.08] text-white tracking-tight">
              From Manuscript to{' '}
              <span className="bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">
                Published
              </span>{' '}
              in 10 Minutes
            </h1>

            <p className="mt-6 text-lg text-slate-300 max-w-xl">
              Upload your manuscript and get back a professionally formatted,
              Amazon KDP-ready book — correct margins, fonts, images, and front
              matter, guaranteed to meet platform requirements.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <button
                onClick={goToWorkflow}
                className="group inline-flex items-center gap-2 rounded-md px-7 py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-lg shadow-blue-600/30 transition"
              >
                Start Formatting Free
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                onClick={goToWorkflow}
                className="inline-flex items-center gap-2 rounded-md px-7 py-3.5 border border-white/20 text-white/90 hover:bg-white/10 transition"
              >
                See How It Works
              </button>
            </div>

            <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-5">
              {TRUST_STATS.map((s) => (
                <div key={s.label}>
                  <div className="text-2xl font-extrabold text-white">{s.value}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="hidden lg:block">
            <BookMockup />
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10">
          <div className="mx-auto max-w-6xl px-4 py-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            <Badge text="Amazon KDP compliant" />
            <Badge text="IngramSpark &amp; Apple Books ready" />
            <Badge text="No formatting experience needed" />
          </div>
        </div>
      </section>

      {/* ---------- How It Works ---------- */}
      <section id="how" className="mx-auto max-w-6xl px-4 py-20 md:py-28 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
            Three steps. One finished book.
          </h2>
          <p className="mt-4 text-slate-500 text-lg">
            No templates to learn, no formatting guides to read — just upload and go.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-8">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="relative">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center">
                    <Icon className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="text-xs font-bold text-slate-300">STEP {i + 1}</div>
                </div>
                <h3 className="mt-4 text-xl font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-slate-500 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- Features ---------- */}
      <section id="features" className="bg-slate-50 border-y border-slate-100 scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-20 md:py-28">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
              Built on the real rules, not a guess
            </h2>
            <p className="mt-4 text-slate-500 text-lg">
              Every page is checked against Amazon&rsquo;s actual publishing
              requirements before you ever hit download.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="bg-white rounded-2xl border border-slate-200 p-6 hover:shadow-md hover:border-slate-300 transition">
                  <div className="w-11 h-11 rounded-lg bg-blue-600 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="mt-4 font-semibold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-500 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- Pricing teaser ---------- */}
      <section id="pricing" className="mx-auto max-w-6xl px-4 py-20 md:py-28 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
            Simple, one-time pricing
          </h2>
          <p className="mt-4 text-slate-500 text-lg">
            No subscriptions. Pick a package when you&rsquo;re ready to download.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {PACKAGES.map((p) => (
            <div
              key={p.id}
              className={[
                'relative rounded-2xl p-7 border bg-white transition',
                p.featured ? 'border-blue-600 ring-1 ring-blue-200 shadow-lg' : 'border-slate-200',
              ].join(' ')}
            >
              {p.featured ? (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="px-3 py-1 text-xs font-semibold rounded-full bg-blue-600 text-white">
                    Most Popular
                  </span>
                </div>
              ) : null}

              <div className="text-lg font-semibold text-slate-900">{p.title}</div>
              <div className="mt-2 text-4xl font-extrabold text-slate-900">
                ${p.price}
                <span className="text-sm font-medium text-slate-400"> one-time</span>
              </div>
              <div className="mt-2 text-sm text-slate-500">{p.desc}</div>

              <button
                onClick={goToWorkflow}
                className={[
                  'mt-6 w-full py-2.5 rounded-md font-semibold transition',
                  p.featured
                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                    : 'border border-slate-200 text-slate-700 hover:bg-slate-50',
                ].join(' ')}
              >
                Get Started
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Closing CTA ---------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950">
        <div className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[32rem] h-72 bg-blue-600/20 rounded-full blur-3xl" />
        <div className="relative z-10 mx-auto max-w-4xl px-4 py-20 text-center">
          <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
            Your book deserves to look professional.
          </h2>
          <p className="mt-4 text-slate-300 text-lg">
            Upload your manuscript and see your formatted book in minutes — free to preview, no account required.
          </p>
          <button
            onClick={goToWorkflow}
            className="mt-8 inline-flex items-center gap-2 rounded-md px-8 py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-lg shadow-blue-600/30 transition"
          >
            Start Formatting Now
            <ArrowRight className="w-4 h-4" />
          </button>
          <div className="mt-6 text-sm text-slate-400">
            Trusted by 10,000+ authors worldwide &bull; ★ 4.9/5 average rating
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
