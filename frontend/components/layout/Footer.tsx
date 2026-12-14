
import Link from 'next/link';
import { Shield, Truck, Headphones, Lock } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-slate-100 dark:bg-[#050811] text-slate-600 dark:text-slate-400 text-xs border-t border-slate-200 dark:border-slate-800 transition-colors duration-200">
      {/* Trust Highlights Section (Ant Design / Shadcn inspired 4-column trust strip) */}
      <div className="border-b border-slate-200 dark:border-slate-800/80 py-6 sm:py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-tech-blue/10 border border-tech-blue/20 flex items-center justify-center text-tech-blue dark:text-tech-cyan shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white text-sm">100% Authentic OEM</div>
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">Direct distributor warranties</div>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-tech-blue/10 border border-tech-blue/20 flex items-center justify-center text-tech-blue dark:text-tech-cyan shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white text-sm">Express GCC Delivery</div>
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">Insured air/ground logistics</div>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-tech-blue/10 border border-tech-blue/20 flex items-center justify-center text-tech-blue dark:text-tech-cyan shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white text-sm">Enterprise Settlement</div>
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">256-Bit SSL & UAE VAT Invoices</div>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-tech-blue/10 border border-tech-blue/20 flex items-center justify-center text-tech-blue dark:text-tech-cyan shrink-0">
              <Headphones className="w-5 h-5" />
            </div>  
            <div>
              <div className="font-bold text-slate-900 dark:text-white text-sm">24/7 Tech AI & Engineers</div>
              <div className="text-slate-500 dark:text-slate-400 text-[11px]">Certified hardware support</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto py-10 sm:py-12 px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8">
        <div className="sm:col-span-2 md:col-span-4 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/60 shadow-sm flex items-center justify-center p-0.5 shrink-0">
              <img
                src="/images/nextech-logo.png"
                alt="NexTech Systems"
                width={32}
                height={32}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="text-base font-black text-slate-900 dark:text-white">
              NEXTECH<span className="text-tech-blue">SYSTEMS</span>
            </div>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed max-w-sm">
            Enterprise computing architecture, high-density AI servers, workstation GPUs, and certified hardware multi-seller marketplace.
          </p>
          <div className="text-slate-400 dark:text-slate-500 text-[11px] font-mono">
            TRN: TRN-100349940500003 • Bayat Centre - 2 29A St - Al Souq Al Kabeer - Al Fahidi - Dubai, UAE
          </div>
        </div>

        <div className="md:col-span-2">
          <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Hardware Catalog</h2>
          <ul className="space-y-2">
            <li><Link href="/products?category=cat_processors" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Processors (CPUs)</Link></li>
            <li><Link href="/products?category=cat_gpus" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Graphics Cards (GPUs)</Link></li>
            <li><Link href="/products?category=cat_motherboards" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Motherboards</Link></li>
            <li><Link href="/products?category=cat_ram" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Memory (RAM)</Link></li>
            <li><Link href="/products?category=cat_storage" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">NVMe Gen5 SSDs</Link></li>
            <li><Link href="/products?category=cat_servers" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Rackmount Servers</Link></li>
          </ul>
        </div>

        <div className="md:col-span-2">
          <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Enterprise Tools</h2>
          <ul className="space-y-2">
            <li><Link href="/pc-builder" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors font-bold text-tech-blue dark:text-tech-cyan">Custom PC Builder</Link></li>
            <li><Link href="/compare" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Hardware Comparison</Link></li>
            <li><Link href="/account/wishlist" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Saved Wishlist</Link></li>
            <li><Link href="/reseller/comnet101/dashboard" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Reseller Vendor Portal</Link></li>
            <li><Link href="/admin" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Admin Command Center</Link></li>
          </ul>
        </div>

        <div className="md:col-span-2">
          <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Assistance & Billing</h2>
          <ul className="space-y-2">
            <li><Link href="/account/orders" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Track Orders & E-Bills</Link></li>
            <li><Link href="/shipping" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Shipping & Delivery</Link></li>
            <li><Link href="/warranty" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Warranty & Claims</Link></li>
            <li><Link href="/privacy" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-tech-blue dark:hover:text-tech-cyan transition-colors">Terms of Enterprise SLA</Link></li>
          </ul>
        </div>

        {/* Beside Assistance & Billing: Official UAE Consumer Rights Emblem */}
        <div className="md:col-span-2 flex items-start justify-start pt-1">
          <a
            href="https://consumerrights.ae"
            target="_blank"
            rel="noopener noreferrer"
            title="Dubai Economy & Tourism (DET) Consumer Protection • Hotline: 600 545555"
            aria-label="UAE Consumer Rights - Be Right Know Your Consumer Rights"
            className="inline-block group focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-full"
          >
            <span className="sr-only">UAE Consumer Rights - Be Right Know Your Consumer Rights</span>
            <picture>
              <source srcSet="/images/consumer-rights.avif" type="image/avif" />
              <img
                src="/images/consumer-rights.png"
                alt="UAE Consumer Rights - Be Right Know Your Consumer Rights"
                width={160}
                height={160}
                className="w-32 h-32 sm:w-36 sm:h-36 md:w-40 md:h-40 object-contain group-hover:scale-105 transition-transform duration-200 drop-shadow-xs"
              />
            </picture>
          </a>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-slate-200 dark:border-slate-800/80 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
        <div>© 2026 NexTech Systems Enterprise FZCO. All rights reserved.</div>
        <div className="flex items-center gap-3 text-slate-400 dark:text-slate-500 font-mono text-[10px]">
          <span>Dubai Economy & Tourism Certified</span>
          <span>•</span>
          <span>UAE TRN: 100349940500003</span>
        </div>
      </div>
    </footer>
  );
}
