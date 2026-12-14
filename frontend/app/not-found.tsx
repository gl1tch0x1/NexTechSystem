import Link from 'next/link';
import type { CSSProperties } from 'react';
import {
  ArrowRight,
  CircuitBoard,
  Cpu,
  FileText,
  Gpu,
  HardDrive,
  Headphones,
  MemoryStick,
  PackageSearch,
  Radar,
  Router,
  ScanSearch,
  Search,
  Server,
  ShieldCheck,
  Truck,
  Unplug,
} from 'lucide-react';
import { buildNoindexMetadata } from '@/lib/seo/metadata';

export const metadata = buildNoindexMetadata(
  'Page Not Found | NexTech Systems',
  'This page could not be found at NexTech Systems. Browse the computer hardware catalogue or build a custom PC instead.'
);

/**
 * Creative 404 — "signal lost" datasheet aesthetic.
 * Pure server component: every animation is CSS (transform/opacity only,
 * prefers-reduced-motion safe), the search box is a plain GET form, and
 * all links point at real catalogue routes. No images, no client JS.
 */
export default function NotFound() {
  const rise = (delay: string): CSSProperties => ({ animationDelay: delay });
  const rot = (deg: string): CSSProperties => ({ '--nf-rot': deg } as CSSProperties);

  const orbitChips = [
    { icon: Cpu, label: 'CPUs', className: 'left-[4%] top-[10%]', delay: '0s', deg: '-8deg' },
    { icon: Gpu, label: 'GPUs', className: 'right-[5%] top-[6%]', delay: '0.9s', deg: '6deg' },
    { icon: MemoryStick, label: 'DDR5 RAM', className: 'left-[7%] bottom-[16%]', delay: '1.7s', deg: '5deg' },
    { icon: Server, label: 'Servers', className: 'right-[7%] bottom-[22%]', delay: '0.4s', deg: '-5deg' },
    { icon: HardDrive, label: 'NVMe SSD', className: 'left-[16%] top-[38%] hidden xl:flex', delay: '2.3s', deg: '3deg' },
    { icon: Router, label: '10GbE', className: 'right-[15%] top-[42%] hidden xl:flex', delay: '1.3s', deg: '-3deg' },
  ];

  const recoveryCards = [
    {
      href: '/products',
      icon: PackageSearch,
      title: 'Browse the Catalogue',
      text: 'Laptops, components, servers and networking — 300+ SKUs in stock in Dubai.',
    },
    {
      href: '/pc-builder',
      icon: CircuitBoard,
      title: 'Build a Custom PC',
      text: 'Pick compatible parts with live socket and wattage validation.',
    },
    {
      href: '/request-quote',
      icon: FileText,
      title: 'Request a Quote',
      text: 'Bulk or enterprise procurement? Get a priced quotation from our team.',
    },
    {
      href: '/warranty',
      icon: ShieldCheck,
      title: 'Check Your Warranty',
      text: 'Verify a serial number and start a manufacturer warranty claim.',
    },
  ];

  const popularSearches = [
    { label: 'Graphics cards', href: '/products?category=gpus' },
    { label: 'Gaming laptops', href: '/products?category=gaming-laptops' },
    { label: 'Dell PowerEdge', href: '/products?brand=dell' },
    { label: 'DDR5 memory', href: '/products?category=ram' },
    { label: 'NVMe SSDs', href: '/products?category=storage-drives' },
  ];

  return (
    <div className="relative overflow-hidden">
      {/* Drifting ambient glows + blueprint grid (decorative) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="nf-grid-bg absolute inset-0" />
        <div className="nf-drift absolute -top-32 left-[8%] h-80 w-80 rounded-full bg-blue-500/15 blur-3xl dark:bg-blue-500/20" />
        <div
          className="nf-drift absolute top-64 right-[4%] h-96 w-96 rounded-full bg-cyan-400/15 blur-3xl dark:bg-cyan-500/15"
          style={{ animationDelay: '-6s' }}
        />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-500/40 to-transparent" />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24 pb-20">
        {/* ============ STAGE: radar + giant 404 ============ */}
        <section aria-label="Page not found" className="relative text-center">
          {/* Radar pulse rings */}
          <div aria-hidden="true" className="absolute left-1/2 top-10 -translate-x-1/2">
            <div className="nf-radar absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cyan-500/40" />
            <div
              className="nf-radar absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-blue-500/35"
              style={{ animationDelay: '1.2s' }}
            />
            <div
              className="nf-radar absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-400/30"
              style={{ animationDelay: '2.4s' }}
            />
            <div className="nf-spin-slow absolute left-1/2 top-1/2 h-[24rem] w-[24rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-blue-500/20 sm:h-[30rem] sm:w-[30rem]" />
          </div>

          {/* Floating hardware chips */}
          {orbitChips.map(({ icon: Icon, label, className, delay, deg }) => (
            <div
              key={label}
              aria-hidden="true"
              className={`absolute z-10 hidden md:flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/80 px-3 py-2 shadow-lg shadow-slate-900/5 backdrop-blur-md dark:border-slate-700/70 dark:bg-slate-900/80 nf-float ${className}`}
              style={{ ...rot(deg), animationDelay: delay }}
            >
              <Icon className="w-4 h-4 text-tech-blue dark:text-cyan-400" />
              <span className="text-[11px] font-mono font-bold tracking-wide text-slate-600 dark:text-slate-300">
                {label}
              </span>
            </div>
          ))}

          <div className="relative z-[5]">
            <p
              className="nf-rise inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-[11px] font-mono font-bold tracking-widest text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400"
              style={rise('0s')}
            >
              <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
              ERR 404 · CONNECTION TERMINATED
            </p>

            <h1 className="nf-rise mt-6" style={rise('0.12s')}>
              <span
                aria-hidden="true"
                data-text="404"
                className="nf-glitch nf-shimmer bg-gradient-to-r from-blue-600 via-cyan-500 to-blue-600 bg-clip-text font-heading text-[clamp(6.5rem,20vw,12rem)] font-black leading-[0.9] tracking-tighter text-transparent"
              >
                404
              </span>
              <span className="sr-only">Page not found — </span>
              <span className="block text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight mt-4">
                Signal lost<span className="text-tech-blue dark:text-cyan-400">.</span>
              </span>
            </h1>

            <p
              className="nf-rise mx-auto mt-5 max-w-xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed"
              style={rise('0.24s')}
            >
              The page or hardware SKU you requested could not be found — it may have been moved,
              renamed or decommissioned. Let&apos;s reroute you to something useful.
            </p>
          </div>
        </section>

        {/* ============ TERMINAL CARD ============ */}
        <div aria-hidden="true" className="nf-rise relative mx-auto mt-12 max-w-xl" style={rise('0.36s')}>
          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-950 shadow-2xl shadow-blue-600/10">
            <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
              <span className="ml-2 font-mono text-[11px] text-slate-500">nextech — diagnostics</span>
              <Radar className="ml-auto w-3.5 h-3.5 text-cyan-400/70" />
            </div>
            <div className="relative px-4 py-4 font-mono text-[12px] sm:text-[13px] leading-relaxed">
              <div className="nf-scanline pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-cyan-400/10 to-transparent" />
              <p className="text-slate-300">
                <span className="text-cyan-400">$</span> ping nextechsystem.com/requested-page
              </p>
              <p className="text-rose-400">PING: destination unreachable — HTTP 404</p>
              <p className="text-slate-400">
                <span className="text-cyan-400">$</span> reroute --to catalogue{' '}
                <span className="nf-blink text-cyan-300">▌</span>
              </p>
            </div>
          </div>
        </div>

        {/* ============ SEARCH ============ */}
        <div className="nf-rise mx-auto mt-10 max-w-xl" style={rise('0.48s')}>
          <form
            action="/products"
            method="get"
            role="search"
            className="group flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg shadow-slate-900/5 transition-all focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-900"
          >
            <ScanSearch className="ml-2 w-5 h-5 shrink-0 text-slate-400 transition-colors group-focus-within:text-tech-blue dark:group-focus-within:text-cyan-400" aria-hidden="true" />
            <label htmlFor="nf-search" className="sr-only">
              Search products
            </label>
            <input
              id="nf-search"
              name="search"
              type="search"
              autoComplete="off"
              placeholder="Search RTX 4090, PowerEdge, DDR5…"
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.97]"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px]">
            <span className="font-mono font-bold uppercase tracking-wider text-slate-400">Popular:</span>
            {popularSearches.map((s) => (
              <Link
                key={s.label}
                href={s.href}
                className="rounded-full border border-slate-200 bg-white/70 px-3 py-1 font-semibold text-slate-600 backdrop-blur transition-all hover:-translate-y-0.5 hover:border-blue-400 hover:text-tech-blue dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-cyan-400 dark:hover:text-cyan-300"
              >
                {s.label}
              </Link>
            ))}
          </div>
        </div>

        {/* ============ RECOVERY SHORTCUTS ============ */}
        <nav aria-label="Helpful destinations" className="mt-14">
          <h2 className="nf-rise text-center text-xs font-mono font-bold uppercase tracking-[0.25em] text-slate-400" style={rise('0.58s')}>
            Rerouting options
          </h2>
          <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recoveryCards.map(({ href, icon: Icon, title, text }, i) => (
              <li key={title} className="nf-rise" style={rise(`${0.68 + i * 0.1}s`)}>
                <Link
                  href={href}
                  className="group relative flex h-full flex-col rounded-3xl border border-slate-200/90 bg-white/80 p-5 backdrop-blur transition-all duration-300 hover:-translate-y-1.5 hover:border-blue-400 hover:shadow-xl hover:shadow-blue-600/10 dark:border-slate-700/70 dark:bg-slate-900/80 dark:hover:border-cyan-400/60 dark:hover:shadow-cyan-500/10"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-tech-blue transition-all group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/70 dark:text-cyan-300 dark:group-hover:bg-cyan-500 dark:group-hover:text-slate-950">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="mt-4 flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white">
                    {title}
                    <ArrowRight className="w-3.5 h-3.5 text-tech-blue transition-transform group-hover:translate-x-1 dark:text-cyan-400" aria-hidden="true" />
                  </span>
                  <span className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* ============ TRUST STRIP ============ */}
        <div
          className="nf-rise mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-slate-200/80 pt-6 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400"
          style={rise('1.05s')}
        >
          <span className="inline-flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-tech-blue dark:text-cyan-400" aria-hidden="true" /> GCC-wide delivery
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-tech-blue dark:text-cyan-400" aria-hidden="true" /> Official warranty
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Headphones className="w-4 h-4 text-tech-blue dark:text-cyan-400" aria-hidden="true" /> Real engineers on support
          </span>
          <Link href="/" className="inline-flex items-center gap-1.5 font-bold text-tech-blue hover:underline dark:text-cyan-400">
            <ArrowRight className="w-3.5 h-3.5 rotate-180" aria-hidden="true" /> Back to homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
