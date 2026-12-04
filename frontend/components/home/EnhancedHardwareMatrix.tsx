'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Product } from '@/types';
import { ProductCard } from '@/components/product/ProductCard';
import {
  Cpu,
  Server,
  HardDrive,
  Layers,
  ArrowRight,
  Sparkles,
  Search,
  Boxes,
  RotateCcw,
  Laptop,
  Flame,
  Monitor,
  X,
  ArrowUpDown,
} from 'lucide-react';

interface EnhancedHardwareMatrixProps {
  products: Product[];
}

/**
 * High-precision computing system priority:
 * Ensures complete systems (Laptops, Gaming Laptops, All-in-Ones, Desktops)
 * always rank before loose pull-out RAM sticks, SSDs, and accessories.
 */
function getComputingPriority(p: Product): number {
  const name = (p.name || '').toLowerCase();
  const cat = (p.categoryName || '').toLowerCase();
  const brand = (p.brandName || '').toLowerCase();

  // Loose pull-out components and generic spare parts have lowest priority
  if (name.includes('pull out') || brand.includes('pull out') || (p.sku && p.sku.toLowerCase().includes('pullout'))) {
    return 10;
  }

  // Accessories, Cables, Bags, Headsets, Mice
  if (
    cat.includes('accessory') ||
    cat.includes('bag') ||
    cat.includes('peripheral') ||
    cat.includes('headset') ||
    name.includes('cestus') ||
    name.includes('mouse') ||
    name.includes('keyboard') ||
    name.includes('docking')
  ) {
    return 20;
  }

  // 1. High-Performance Gaming Laptops
  if (
    cat.includes('gaming laptop') ||
    name.includes('alienware') ||
    name.includes('omen') ||
    name.includes('rog') ||
    name.includes('predator helios') ||
    name.includes('legion') ||
    name.includes('katana') ||
    name.includes('vector 16')
  ) {
    return 100;
  }

  // 2. Laptops, Mobile Workstations, Ultrabooks, MacBooks
  if (
    cat.includes('laptop') ||
    name.includes('macbook') ||
    name.includes('thinkpad') ||
    name.includes('zenbook') ||
    name.includes('xps') ||
    name.includes('latitude') ||
    name.includes('elitebook') ||
    name.includes('vivobook') ||
    name.includes('ideapad') ||
    name.includes('yoga')
  ) {
    return 95;
  }

  // 3. All-in-One PCs & Desktop Workstations
  if (
    cat.includes('all-in-one') ||
    cat.includes('desktop') ||
    name.includes('all in one') ||
    name.includes('optiplex') ||
    name.includes('ideacentre')
  ) {
    return 90;
  }

  // 4. Servers & Enterprise Infrastructure
  if (cat.includes('server') || cat.includes('network') || name.includes('poweredge') || name.includes('cisco') || name.includes('ubiquiti')) {
    return 75;
  }

  // 5. Processors & Dedicated GPUs
  if (name.includes('rtx') || name.includes('geforce') || name.includes('ryzen') || name.includes('core i9') || name.includes('core i7') || cat.includes('processor')) {
    return 60;
  }
  if (cat.includes('component')) return 50;

  // 6. Displays & Storage
  if (cat.includes('monitor') || cat.includes('display')) return 45;
  if (cat.includes('storage') || name.includes('ssd') || name.includes('hdd')) return 40;

  return 30;
}

export function EnhancedHardwareMatrix({ products }: EnhancedHardwareMatrixProps) {
  const [activeTab, setActiveTab] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('FEATURED');

  const tabs = [
    { id: 'ALL', label: 'All Systems & Hardware', icon: Sparkles },
    { id: 'LAPTOPS', label: 'Laptops & Workstations', icon: Laptop },
    { id: 'GAMING', label: 'Gaming & HPC Systems', icon: Flame },
    { id: 'DESKTOPS', label: 'All-in-One & Desktops', icon: Monitor },
    { id: 'CPUS', label: 'Processors (CPUs)', icon: Cpu },
    { id: 'SERVERS', label: 'Servers & Networking', icon: Server },
    { id: 'STORAGE', label: 'NVMe & Storage', icon: HardDrive },
    { id: 'COMPONENTS', label: 'Components & Memory', icon: Layers },
  ];

  const filteredAndSortedProducts = useMemo(() => {
    const uniqueProducts = new Map<string, Product>();
    for (const product of products) {
      const identity = product.id?.trim() || product.sku?.trim() || product.slug?.trim();
      if (!identity) continue;
      if (!uniqueProducts.has(identity)) uniqueProducts.set(identity, product);
    }

    return Array.from(uniqueProducts.values())
      .filter(p => {
        // Tab Filter
        const name = (p.name || '').toLowerCase();
        const cat = (p.categoryName || '').toLowerCase();
        const sku = (p.sku || '').toLowerCase();
        const brand = (p.brandName || '').toLowerCase();

        if (activeTab === 'LAPTOPS') {
          const isLaptop =
            cat.includes('laptop') ||
            name.includes('laptop') ||
            name.includes('notebook') ||
            name.includes('macbook') ||
            name.includes('thinkpad') ||
            name.includes('zenbook') ||
            name.includes('xps') ||
            name.includes('latitude') ||
            name.includes('elitebook') ||
            name.includes('yoga') ||
            name.includes('ideapad');
          if (!isLaptop) return false;
        } else if (activeTab === 'GAMING') {
          const isGaming =
            cat.includes('gaming') ||
            name.includes('gaming') ||
            name.includes('alienware') ||
            name.includes('omen') ||
            name.includes('rog') ||
            name.includes('tuf') ||
            name.includes('predator') ||
            name.includes('legion') ||
            name.includes('nitro') ||
            name.includes('katana') ||
            name.includes('vector');
          if (!isGaming) return false;
        } else if (activeTab === 'DESKTOPS') {
          const isDesktop =
            cat.includes('desktop') ||
            cat.includes('all_in_one') ||
            cat.includes('all-in-one') ||
            name.includes('all in one') ||
            name.includes('desktop') ||
            name.includes('aio') ||
            name.includes('optiplex') ||
            name.includes('thinkcentre') ||
            name.includes('ideacentre');
          if (!isDesktop) return false;
        } else if (activeTab === 'CPUS') {
          const isCpu =
            (name.includes('core') || name.includes('ryzen') || name.includes('cpu') || name.includes('intel') || name.includes('amd') || name.includes('xeon')) &&
            !name.includes('rtx') &&
            !name.includes('geforce') &&
            !cat.includes('laptop');
          if (!isCpu && !cat.includes('processor') && !cat.includes('cpu')) return false;
        } else if (activeTab === 'SERVERS') {
          const isServer =
            cat.includes('server') ||
            cat.includes('network') ||
            name.includes('server') ||
            name.includes('poweredge') ||
            name.includes('switch') ||
            name.includes('cisco') ||
            name.includes('ubiquiti') ||
            name.includes('mikrotik');
          if (!isServer) return false;
        } else if (activeTab === 'STORAGE') {
          const isStorage =
            cat.includes('storage') ||
            name.includes('ssd') ||
            name.includes('nvme') ||
            name.includes('hard disk') ||
            name.includes('hdd') ||
            name.includes('wd') ||
            name.includes('sandisk');
          if (!isStorage) return false;
        } else if (activeTab === 'COMPONENTS') {
          const isComp =
            cat.includes('component') ||
            cat.includes('memory') ||
            cat.includes('motherboard') ||
            name.includes('ddr') ||
            name.includes('ram');
          if (!isComp) return false;
        }

        // Search Filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const match = name.includes(q) || sku.includes(q) || brand.includes(q) || cat.includes(q);
          if (!match) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const priceA = a.salePrice || a.price;
        const priceB = b.salePrice || b.price;

        if (sortBy === 'PRICE_ASC') return priceA - priceB;
        if (sortBy === 'PRICE_DESC') return priceB - priceA;
        if (sortBy === 'STOCK_DESC') return b.stock - a.stock;

        // Default 'FEATURED':
        // 1. Featured badge status
        const featA = a.isFeatured ? 1 : 0;
        const featB = b.isFeatured ? 1 : 0;
        if (featB !== featA) return featB - featA;

        // 2. Hardware priority (Laptops & Computing Devices first, loose pull-out RAMs/SSDs last)
        const prioA = getComputingPriority(a);
        const prioB = getComputingPriority(b);
        if (prioB !== prioA) return prioB - prioA;

        return 0;
      });
  }, [products, activeTab, searchQuery, sortBy]);

  const displayList = filteredAndSortedProducts.slice(0, 8);

  return (
    <section className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200/90 dark:border-slate-800">
        <div>
          <h2 className="font-heading text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Enterprise Hardware & Component Catalog
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl mt-1 leading-relaxed">
            Engineered for mission-critical datacenter, high-performance computing (HPC), and workstation architectures with verified local UAE pool availability.
          </p>
        </div>

        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:text-blue-700 dark:hover:text-cyan-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/40 transition-all shrink-0 w-fit"
        >
          <span>View All Products</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Control Bar: Dual-Tier Professional Category Navigation + Search & Sort Toolbar */}
      <div className="space-y-3.5">
        {/* Tier 1: Category Segmented Navigation Tabs */}
        <div className="relative w-full">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1.5 px-2 bg-slate-100/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            {tabs.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer z-10 ${
                    isActive
                      ? 'text-white font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="matrixActiveTabIndicator"
                      className="absolute inset-0 rounded-xl bg-blue-600 shadow-xs -z-10"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tier 2: Dedicated Search Input, Result Counter & Sort Control Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900/60 p-2 sm:p-2.5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80">
          {/* Hardware Search Input */}
          <div className="relative flex-1 max-w-md w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search hardware by model, SKU, spec (e.g. RTX 4090, i9, OMEN)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9.5 pr-8 py-2 w-full text-xs font-medium rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right Controls: Matching Counter & Sort Dropdown */}
          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-medium">
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {filteredAndSortedProducts.length}
              </span>
              <span>{filteredAndSortedProducts.length === 1 ? 'system matched' : 'systems matched'}</span>
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-1.5 shadow-2xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="text-xs font-semibold bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer pr-1"
              >
                <option value="FEATURED">Featured First</option>
                <option value="PRICE_ASC">Price: Low to High</option>
                <option value="PRICE_DESC">Price: High to Low</option>
                <option value="STOCK_DESC">Highest Stock</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tier 3: Active Filter Feedback Tag (when searching) */}
        {searchQuery.trim() && (
          <div className="flex items-center gap-2 pt-0.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400 text-2xs uppercase tracking-wider font-semibold">
              Active Filter:
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40 font-medium">
              <span>Keyword: &ldquo;{searchQuery}&rdquo;</span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="hover:text-blue-900 dark:hover:text-white cursor-pointer"
                title="Remove keyword filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveTab('ALL');
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-xs underline cursor-pointer ml-1"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Product Grid or Empty State with smooth crossfade */}
      <AnimatePresence mode="wait">
        {displayList.length > 0 ? (
          <motion.div
            key={activeTab + sortBy}
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: {
                  staggerChildren: 0.05,
                },
              },
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            {displayList.map((product, index) => (
              <motion.div
                key={product.id || product.sku || product.slug || `product-${index}`}
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
                }}
              >
                <ProductCard product={product} />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="p-12 text-center rounded-3xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <Boxes className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">No components matched your criteria</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Try adjusting your search query or switching to another category tab to view all available SKUs.
            </p>
            <button
              onClick={() => {
                setActiveTab('ALL');
                setSearchQuery('');
                setSortBy('FEATURED');
              }}
              className="px-4 py-2 rounded-xl bg-tech-blue text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm hover:scale-102 active:scale-98 transition-transform cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom CTA to Full Catalog */}
      <div className="pt-2 flex items-center justify-between">
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
          Showing {displayList.length} of {filteredAndSortedProducts.length} matched enterprise components
        </div>

        <Link
          href="/products"
          className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-bold transition-all flex items-center gap-1.5"
        >
          <span>Open Full Hardware Catalog</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </section>
  );
}
