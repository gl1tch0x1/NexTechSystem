'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { ApiClient } from '@/lib/api-client';
import { DEFAULT_PRODUCT_PLACEHOLDER, isPlaceholderImageUrl, productImageUrl } from '@/lib/product-image-url';
import { formatPrice, getSecureRandomInt } from '@/lib/utils';
import {
  Product,
  ProductVariant,
  Category,
  Brand,
  SellerType,
  Reseller
} from '@/types';
import {
  SPECIFICATION_FIELDS,
  SPECIFICATION_PRESETS,
  SPECIFICATION_GROUPS
} from '@/lib/specification-presets';
import { DEFAULT_CATEGORIES, DEFAULT_BRANDS } from '@/lib/default-taxonomy';
import {
  Package,
  Layers,
  Image as ImageIcon,
  DollarSign,
  Truck,
  Sparkles,
  ShieldCheck,
  Check,
  X,
  Plus,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Percent,
  ArrowLeft,
  Save,
  ChevronRight,
  CheckCircle2,
  Eye,
  Star,
  Warehouse,
  MapPin,
  MoveLeft,
  MoveRight,
  UploadCloud,
  Laptop,
  CircuitBoard,
  Cpu,
  HardDrive,
  Database,
  Server,
  Monitor
} from 'lucide-react';
import { convertImageFileToWebP } from '@/lib/image-utils';

const WAREHOUSE_LOCATIONS = [
  { id: 'loc_dxb_main', name: 'Dubai Logistics Hub (JAFZA)', city: 'Dubai', code: 'DXB-01' },
  { id: 'loc_deira_tech', name: 'Deira Showroom & Technical Center', city: 'Dubai', code: 'DXB-02' },
  { id: 'loc_auh_hub', name: 'Abu Dhabi Regional Distribution Hub', city: 'Abu Dhabi', code: 'AUH-01' },
  { id: 'loc_shj_depot', name: 'Sharjah Industrial Logistics Depot', city: 'Sharjah', code: 'SHJ-01' },
];

const DEFAULT_FALLBACK_IMAGE = DEFAULT_PRODUCT_PLACEHOLDER;

/**
 * Validates and sanitizes image URLs to prevent DOM-based XSS (CWE-79 / js/xss-through-dom).
 * Strictly complies with CodeQL's MetacharEscapeSanitizer and UriEncodingSanitizer.
 */
function getSafeImageUrl(url: unknown, fallback: string = DEFAULT_FALLBACK_IMAGE): string {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  // Explicitly block dangerous pseudo-protocols
  if (/^(javascript|vbscript|data:(?!image\/))/i.test(trimmed)) {
    return fallback;
  }

  // Safely allow data:image URLs (base64 / SVG)
  if (trimmed.startsWith('data:image/')) {
    const escaped = trimmed.replace(/[<>'"]/g, '');
    return escaped;
  }

  // Strictly validate HTTP, HTTPS, or safe relative paths
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  ) {
    try {
      const parsed = new URL(trimmed, 'https://nextech.local');
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        const escaped = trimmed.replace(/[<>'"]/g, '');
        return encodeURI(escaped);
      }
    } catch {
      if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
        const escaped = trimmed.replace(/[<>'"]/g, '');
        return encodeURI(escaped);
      }
    }
  }

  return fallback;
}

export function getCategoryIcon(categoryId?: string, className: string = 'w-5 h-5') {
  const id = (categoryId || '').toLowerCase();
  if (id.includes('laptop') || id.includes('notebook')) return <Laptop className={className} />;
  if (id.includes('gpu') || id.includes('graphic')) return <CircuitBoard className={className} />;
  if (id.includes('processor') || id.includes('cpu')) return <Cpu className={className} />;
  if (id.includes('storage') || id.includes('ssd') || id.includes('hdd') || id.includes('drive')) return <HardDrive className={className} />;
  if (id.includes('ram') || id.includes('memory')) return <Database className={className} />;
  if (id.includes('server')) return <Server className={className} />;
  if (id.includes('monitor') || id.includes('display')) return <Monitor className={className} />;
  return <Package className={className} />;
}

export function getPresetIcon(iconType: string, className: string = 'w-4 h-4') {
  switch (iconType) {
    case 'laptop': return <Laptop className={className} />;
    case 'gpu': return <CircuitBoard className={className} />;
    case 'cpu': return <Cpu className={className} />;
    case 'ssd': return <HardDrive className={className} />;
    case 'ram': return <Database className={className} />;
    case 'server': return <Server className={className} />;
    default: return <Package className={className} />;
  }
}

export interface HardwarePreset {
  label: string;
  category: string;
  catId: string;
  brand: string;
  iconType: 'laptop' | 'gpu' | 'cpu' | 'ssd' | 'ram' | 'server';
  fullTitle: string;
  skuPrefix: string;
  price: number;
  costPrice: number;
  originalPrice: number;
  weight: number;
  dimensions: { length: number; width: number; height: number; unit: 'cm' };
  hsCode: string;
  warranty: string;
  shortDesc: string;
  specs: Record<string, string>;
  collections: string[];
  tags: string[];
}

export const HARDWARE_IMAGE_PRESETS: HardwarePreset[] = [
  {
    label: 'HP ProBook 460 G11',
    category: 'Laptops',
    catId: 'cat_laptops',
    brand: 'HP',
    iconType: 'laptop',
    fullTitle: 'HP ProBook 460 G11 Intel Core Ultra 5 125U 16.0" WUXGA Business Laptop',
    skuPrefix: 'LPT',
    price: 3499,
    costPrice: 2899,
    originalPrice: 3899,
    weight: 1.74,
    dimensions: { length: 35.9, width: 25.1, height: 1.9, unit: 'cm' },
    hsCode: '8471.30.01',
    warranty: '3 Years Official Manufacturer Warranty',
    shortDesc: 'Commercial 16-inch laptop powered by Intel Meteor Lake with AI Boost NPU and 16GB DDR5.',
    specs: {
      Condition: 'Brand New (Factory Sealed)',
      'Product Category': 'Laptops',
      'Processor Brand': 'Intel',
      'Processor Model': 'Core Ultra 5 125U',
      'Processor Cores': 'Dodeca-Core (12 Cores)',
      'RAM Capacity': '16GB',
      'RAM Type': 'DDR5 5600MHz',
      'Storage Capacity': '512GB SSD',
      'Storage Type': 'NVMe PCIe 4.0 SSD',
      'Screen Size': '16.0" WUXGA',
      'Display Technology': 'IPS Antiglare LED',
      'Operating System': 'FreeDOS',
      'Keyboard Language': 'English / Arabic',
      'Backlit Keyboard': 'Yes',
      'Fingerprint Reader': 'Yes',
      Color: 'Pike Silver',
      Warranty: '3 Years Official Manufacturer Warranty',
    },
    collections: ['Laptops', 'Home & Business Laptops'],
    tags: ['Work Laptop', 'UAE', 'ProBook 460 G11'],
  },
  {
    label: 'ASUS ROG Astral RTX 5090',
    category: 'GPUs',
    catId: 'cat_gpus',
    brand: 'ASUS',
    iconType: 'gpu',
    fullTitle: 'ASUS ROG Astral GeForce RTX 5090 OC Edition 32GB GDDR7 Flagship Gaming GPU',
    skuPrefix: 'GPU',
    price: 8999,
    costPrice: 7499,
    originalPrice: 9999,
    weight: 2.45,
    dimensions: { length: 35.8, width: 14.9, height: 7.1, unit: 'cm' },
    hsCode: '8473.30.10',
    warranty: '3 Years Official Manufacturer Warranty',
    shortDesc: 'Next-gen flagship Blackwell architecture with 32GB GDDR7, axial-tech cooling, and PCIe 5.0.',
    specs: {
      Condition: 'Brand New (Factory Sealed)',
      'Product Category': 'Graphics Cards',
      'Graphics Card': 'NVIDIA GeForce RTX 5090 32GB',
      'Graphics Memory': '32GB GDDR7',
      'Form Factor': 'Quad-Slot (3.8-Slot)',
      'Power Supply Wattage': '600W TDP (1000W PSU Recommended)',
      Warranty: '3 Years Official Manufacturer Warranty',
      'Country of Origin': 'Taiwan',
    },
    collections: ['Graphics Cards', 'Gaming Hardware'],
    tags: ['RTX 5090', 'Blackwell', 'GDDR7', 'ASUS ROG'],
  },
  {
    label: 'Intel Core Ultra 9 285K',
    category: 'CPUs',
    catId: 'cat_processors',
    brand: 'Intel',
    iconType: 'cpu',
    fullTitle: 'Intel Core Ultra 9 285K Arrow Lake 24-Core 5.7GHz LGA1851 Desktop Processor',
    skuPrefix: 'CPU',
    price: 2599,
    costPrice: 2099,
    originalPrice: 2899,
    weight: 0.35,
    dimensions: { length: 12.0, width: 11.5, height: 4.5, unit: 'cm' },
    hsCode: '8542.31.00',
    warranty: '3 Years Official Manufacturer Warranty',
    shortDesc: 'Arrow Lake-S flagship 24-core unlocked desktop processor with dedicated NPU for local AI.',
    specs: {
      Condition: 'Brand New (Factory Sealed)',
      'Product Category': 'Processors (CPUs)',
      'Processor Brand': 'Intel',
      'Processor Model': 'Core Ultra 9 285K',
      'Processor Generation': 'Core Ultra Series 2 (Arrow Lake)',
      'Processor Cores': '24 Cores (8P + 16E)',
      'Socket Type': 'LGA1851',
      'Power Supply Wattage': '125W Base / 250W Boost',
      Warranty: '3 Years Official Manufacturer Warranty',
    },
    collections: ['Processors', 'CPUs'],
    tags: ['Ultra 9', 'Arrow Lake', 'LGA1851', 'Intel'],
  },
  {
    label: 'Samsung 990 PRO NVMe 4TB',
    category: 'Storage',
    catId: 'cat_storage',
    brand: 'Samsung',
    iconType: 'ssd',
    fullTitle: 'Samsung 990 PRO 4TB NVMe M.2 2280 PCIe 4.0 Internal Solid State Drive with Heatsink',
    skuPrefix: 'SSD',
    price: 1499,
    costPrice: 1149,
    originalPrice: 1799,
    weight: 0.15,
    dimensions: { length: 8.0, width: 2.4, height: 0.9, unit: 'cm' },
    hsCode: '8471.70.30',
    warranty: '5 Years Enterprise Gold Warranty',
    shortDesc: 'Top-tier PCIe 4.0 NVMe read speeds up to 7,450 MB/s with smart thermal control heatsink.',
    specs: {
      Condition: 'Brand New (Factory Sealed)',
      'Product Category': 'Storage (NVMe/SSD/HDD)',
      'Storage Capacity': '4TB',
      'Storage Type': 'NVMe PCIe 4.0 SSD',
      'Form Factor': 'M.2 2280',
      Warranty: '5 Years Enterprise Gold Warranty',
    },
    collections: ['Enterprise Storage', 'NVMe SSDs'],
    tags: ['990 PRO', 'PCIe 4.0', '4TB', 'Samsung'],
  },
  {
    label: 'Corsair Dominator Titanium DDR5',
    category: 'RAM',
    catId: 'cat_ram',
    brand: 'Corsair',
    iconType: 'ram',
    fullTitle: 'Corsair Dominator Titanium RGB 64GB (2x32GB) DDR5 7200MHz CL34 High-Performance Memory',
    skuPrefix: 'RAM',
    price: 1299,
    costPrice: 999,
    originalPrice: 1499,
    weight: 0.28,
    dimensions: { length: 15.0, width: 12.0, height: 2.5, unit: 'cm' },
    hsCode: '8473.30.90',
    warranty: 'Lifetime Limited Warranty',
    shortDesc: 'Ultra-low latency DDR5 dual-channel kit with forged aluminum and customizable lighting top bars.',
    specs: {
      Condition: 'Brand New (Factory Sealed)',
      'Product Category': 'Memory (RAM)',
      'RAM Capacity': '64GB (2x32GB)',
      'RAM Type': 'DDR5 7200MHz CL34',
      Warranty: 'Lifetime Limited Warranty',
    },
    collections: ['Memory', 'DDR5 RAM'],
    tags: ['Dominator Titanium', 'DDR5', '64GB', 'Corsair'],
  },
  {
    label: 'Dell PowerEdge R760 2U Server',
    category: 'Servers',
    catId: 'cat_servers',
    brand: 'Dell Technologies',
    iconType: 'server',
    fullTitle: 'Dell PowerEdge R760 2U Rack Server Dual Intel Xeon Gold 6430 128GB DDR5 ECC',
    skuPrefix: 'SRV',
    price: 24999,
    costPrice: 20499,
    originalPrice: 28999,
    weight: 28.5,
    dimensions: { length: 71.0, width: 48.2, height: 8.6, unit: 'cm' },
    hsCode: '8471.50.01',
    warranty: '5 Years Enterprise Gold Warranty',
    shortDesc: '2-socket 2U rack server engineered for intense compute workloads, virtualization, and AI inference.',
    specs: {
      Condition: 'Brand New (Factory Sealed)',
      'Product Category': 'Enterprise Rackmount Servers',
      'Processor Brand': 'Intel',
      'Processor Model': 'Dual Intel Xeon Gold 6430 (64 Cores Total)',
      'Socket Type': 'LGA4677',
      'RAM Capacity': '128GB DDR5 ECC Registered',
      'RAM Type': 'DDR5 4800MHz ECC RDIMM',
      'Storage Capacity': '8x 2.5" Hot-Plug NVMe/SAS Bays',
      'Form Factor': '2U Rackmount',
      'Power Supply Wattage': 'Dual 1400W Titanium Hot-Plug Redundant',
      Warranty: '5 Years Enterprise Gold Warranty',
    },
    collections: ['Servers', 'Enterprise Rackmount Servers'],
    tags: ['PowerEdge', 'R760', 'Xeon Gold', 'Dell'],
  },
];

const CONDITION_OPTIONS = [
  'Brand New (Factory Sealed)',
  'Enterprise Refurbished (Grade A)',
  'Open Box (Certified Tested)',
];

const WARRANTY_OPTIONS = [
  '1 Year Standard Warranty',
  '2 Years Commercial Warranty',
  '3 Years Official Manufacturer Warranty',
  '5 Years Enterprise Gold Warranty',
  'Lifetime Limited Warranty',
];

export const SIMPLE_CATEGORY_SPECS: Record<string, { label: string; key: string; placeholder: string; options?: string[] }[]> = {
  cat_laptops: [
    { label: 'Processor (CPU)', key: 'Processor Model', placeholder: 'e.g. Intel Core i9-14900HX or Apple M3 Pro', options: ['Intel Core i7-14700HX', 'Intel Core i9-14900HX', 'Intel Core Ultra 7 155H', 'Intel Core Ultra 9 185H', 'AMD Ryzen 7 8845HS', 'AMD Ryzen 9 7945HX', 'Apple M3 Pro', 'Apple M3 Max'] },
    { label: 'RAM / Memory', key: 'RAM Capacity', placeholder: 'e.g. 16GB DDR5', options: ['16GB DDR5', '32GB DDR5', '64GB DDR5', '16GB LPDDR5X', '32GB LPDDR5X'] },
    { label: 'Storage (SSD)', key: 'Storage Capacity', placeholder: 'e.g. 1TB NVMe SSD', options: ['512GB NVMe SSD', '1TB NVMe PCIe 4.0 SSD', '2TB NVMe PCIe 4.0 SSD', '4TB NVMe SSD'] },
    { label: 'Graphics Card (GPU)', key: 'Graphics Card', placeholder: 'e.g. NVIDIA GeForce RTX 4070 8GB', options: ['NVIDIA GeForce RTX 4060 8GB', 'NVIDIA GeForce RTX 4070 8GB', 'NVIDIA GeForce RTX 4080 12GB', 'NVIDIA GeForce RTX 4090 16GB', 'Intel Arc Graphics', 'Integrated Radeon 780M'] },
    { label: 'Screen / Display', key: 'Screen Size', placeholder: 'e.g. 16.0" QHD+ 240Hz IPS', options: ['14.0" OLED 120Hz', '15.6" FHD 144Hz IPS', '16.0" QHD+ 240Hz IPS', '16.0" 3.2K 165Hz Mini-LED', '17.3" QHD 240Hz'] },
    { label: 'Operating System', key: 'Operating System', placeholder: 'e.g. Windows 11 Pro', options: ['Windows 11 Pro', 'Windows 11 Home', 'macOS Sonoma', 'macOS Sequoia', 'FreeDOS', 'Ubuntu Linux'] },
  ],
  cat_gpus: [
    { label: 'GPU Chipset', key: 'GPU Chipset', placeholder: 'e.g. GeForce RTX 4080 Super', options: ['GeForce RTX 4070 Super', 'GeForce RTX 4070 Ti Super', 'GeForce RTX 4080 Super', 'GeForce RTX 4090', 'Radeon RX 7800 XT', 'Radeon RX 7900 XTX'] },
    { label: 'VRAM / Memory', key: 'VRAM Capacity', placeholder: 'e.g. 16GB GDDR6X', options: ['12GB GDDR6X', '16GB GDDR6', '16GB GDDR6X', '24GB GDDR6X', '32GB GDDR7'] },
    { label: 'Interface', key: 'Interface', placeholder: 'e.g. PCIe 4.0 x16', options: ['PCIe 4.0 x16', 'PCIe 5.0 x16'] },
    { label: 'Power Connectors', key: 'Power Connector', placeholder: 'e.g. 1x 16-pin (12VHPWR)', options: ['1x 16-pin (12VHPWR)', '2x 8-pin PCIe', '3x 8-pin PCIe', '1x 8-pin PCIe'] },
    { label: 'Recommended PSU', key: 'Recommended PSU', placeholder: 'e.g. 750W or 850W Gold', options: ['650W', '750W', '850W', '1000W', '1200W'] },
  ],
  cat_processors: [
    { label: 'Socket Type', key: 'Socket Type', placeholder: 'e.g. LGA1700 or AM5', options: ['LGA1700', 'LGA1851', 'AM5', 'AM4', 'TR5'] },
    { label: 'Cores & Threads', key: 'Processor Cores', placeholder: 'e.g. 24 Cores (8P + 16E) / 32 Threads', options: ['8 Cores / 16 Threads', '12 Cores / 24 Threads', '14 Cores / 20 Threads', '16 Cores / 32 Threads', '20 Cores / 28 Threads', '24 Cores / 32 Threads'] },
    { label: 'Base / Boost Clock', key: 'Boost Clock', placeholder: 'e.g. 3.4 GHz Base / 5.8 GHz Boost', options: ['Up to 5.0 GHz', 'Up to 5.4 GHz', 'Up to 5.7 GHz', 'Up to 6.0 GHz'] },
    { label: 'TDP / Power', key: 'TDP', placeholder: 'e.g. 65W or 125W', options: ['65W', '105W', '125W', '170W', '253W'] },
    { label: 'Integrated Graphics', key: 'Integrated Graphics', placeholder: 'e.g. Intel UHD 770 or AMD Radeon', options: ['Intel UHD Graphics 770', 'AMD Radeon Graphics (RDNA 2)', 'None (Discrete GPU Required)'] },
  ],
  cat_storage: [
    { label: 'Storage Capacity', key: 'Storage Capacity', placeholder: 'e.g. 2TB', options: ['500GB', '1TB', '2TB', '4TB', '8TB'] },
    { label: 'Drive Type', key: 'Storage Type', placeholder: 'e.g. NVMe PCIe 4.0 M.2 SSD', options: ['NVMe PCIe 4.0 M.2 SSD', 'NVMe PCIe 5.0 M.2 SSD', '2.5" SATA III SSD', '3.5" Enterprise SATA HDD'] },
    { label: 'Form Factor', key: 'Form Factor', placeholder: 'e.g. M.2 2280', options: ['M.2 2280', 'M.2 2230', '2.5-inch', '3.5-inch'] },
    { label: 'Max Read Speed', key: 'Read Speed', placeholder: 'e.g. 7450 MB/s', options: ['3500 MB/s', '5000 MB/s', '7000 MB/s', '7450 MB/s', '10000+ MB/s (Gen5)'] },
    { label: 'Warranty', key: 'Warranty', placeholder: 'e.g. 5 Years Limited Warranty', options: ['3 Years Limited Warranty', '5 Years Enterprise Warranty', '5 Years Manufacturer Warranty'] },
  ],
  cat_ram: [
    { label: 'RAM Capacity', key: 'RAM Capacity', placeholder: 'e.g. 32GB (2x16GB)', options: ['16GB (1x16GB)', '16GB (2x8GB)', '32GB (2x16GB)', '64GB (2x32GB)', '128GB (4x32GB)'] },
    { label: 'Memory Type', key: 'RAM Type', placeholder: 'e.g. DDR5 6000MHz CL30', options: ['DDR5 5600MHz', 'DDR5 6000MHz CL30', 'DDR5 6400MHz', 'DDR5 7200MHz', 'DDR4 3200MHz', 'DDR4 3600MHz'] },
    { label: 'Form Factor', key: 'Form Factor', placeholder: 'e.g. 288-pin DIMM (Desktop) or SO-DIMM (Laptop)', options: ['288-pin DIMM (Desktop)', '262-pin SO-DIMM (Laptop)', 'CAMM2'] },
    { label: 'RGB Lighting', key: 'RGB Lighting', placeholder: 'Yes or No', options: ['RGB Addressable Lighting', 'Non-RGB Stealth Black', 'White Heatspreader'] },
  ],
  cat_monitors: [
    { label: 'Screen Size', key: 'Screen Size', placeholder: 'e.g. 27" or 32"', options: ['24.5"', '27"', '31.5"', '34" Ultrawide', '49" Super Ultrawide'] },
    { label: 'Resolution', key: 'Resolution', placeholder: 'e.g. 2560x1440 (QHD) or 3840x2160 (4K)', options: ['1920x1080 (FHD)', '2560x1440 (QHD)', '3440x1440 (UWQHD)', '3840x2160 (4K UHD)', '5120x1440 (Dual QHD)'] },
    { label: 'Refresh Rate', key: 'Refresh Rate', placeholder: 'e.g. 180Hz or 240Hz', options: ['75Hz', '144Hz', '165Hz', '180Hz', '240Hz', '360Hz', '540Hz'] },
    { label: 'Panel Type', key: 'Panel Type', placeholder: 'e.g. Fast IPS or QD-OLED', options: ['Fast IPS', 'IPS Antiglare', 'VA Curved', 'QD-OLED', 'WOLED', 'Mini-LED IPS'] },
    { label: 'Response Time', key: 'Response Time', placeholder: 'e.g. 1ms (GtG) or 0.03ms (GtG)', options: ['1ms (GtG)', '0.5ms (GtG)', '0.03ms (GtG OLED)', '4ms (GtG)'] },
  ],
};

export interface TieredPrice {
  minQty: number;
  discountPercent: number;
  unitPrice: number;
}

const FX_RATES: Record<'AED' | 'USD' | 'EUR' | 'GBP' | 'SAR' | 'QAR' | 'KWD' | 'INR', { rate: number; symbol: string; label: string }> = {
  AED: { rate: 1.0, symbol: 'AED', label: 'AED (Base)' },
  USD: { rate: 0.272, symbol: '$', label: 'USD ($)' },
  EUR: { rate: 0.251, symbol: '€', label: 'EUR (€)' },
  GBP: { rate: 0.214, symbol: '£', label: 'GBP (£)' },
  SAR: { rate: 1.020, symbol: 'SAR', label: 'SAR (ر.س)' },
  QAR: { rate: 0.991, symbol: 'QAR', label: 'QAR (ر.ق)' },
  KWD: { rate: 0.084, symbol: 'KWD', label: 'KWD (د.ك)' },
  INR: { rate: 22.78, symbol: '₹', label: 'INR (₹)' },
};

const formatFxPrice = (amount: number, cur: keyof typeof FX_RATES): string => {
  const rateInfo = FX_RATES[cur] || FX_RATES.AED;
  const converted = Math.round((amount || 0) * rateInfo.rate).toLocaleString();
  const isPrefix = ['$', '€', '£', '₹'].includes(rateInfo.symbol);
  return isPrefix ? `${rateInfo.symbol}${converted}` : `${rateInfo.symbol} ${converted}`;
};

export interface ProductFormData {
  title: string;
  slug: string;
  sku: string;
  barcode: string;
  shortDescription: string;
  description: string;
  condition: string;
  warrantyYears: number;
  warranty: string;
  price: number;
  originalPrice: number;
  costPrice: number;
  discountPercentage: number;
  chargeTax: boolean;
  unitPrice?: number;
  unitMeasure?: string;
  stock: number;
  lowStockThreshold: number;
  inventoryTracked: boolean;
  allowBackorder: boolean;
  warehouseLocation: string;
  locations: {
    locationId: string;
    locationName: string;
    city: string;
    binLocation?: string;
    safetyStock?: number;
    quantity: number;
    available: number;
    committed: number;
    unavailable: number;
    onHand: number;
  }[];
  tieredPricing?: TieredPrice[];
  targetMargin?: number;
  mapPrice?: number;
  weight?: number;
  dimensions: {
    length: number;
    width: number;
    height: number;
    unit: 'cm' | 'in';
  };
  hsCode?: string;
  isPhysical: boolean;
  collections: string[];
  tags: string[];
  primaryImage: string;
  images: string[];
  sellerType: SellerType;
  resellerId: string;
  resellerName: string;
  resellerCode: string;
  categoryId: string;
  categoryName: string;
  brandId: string;
  brandName: string;
  socket: string;
  tdp: number;
  formFactor: string;
  specifications: Record<string, string>;
  customSpecs: { key: string; value: string }[];
  hasVariants: boolean;
  variantOptions: { name: string; values: string[] }[];
  variants: ProductVariant[];
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
}

type TabKey = 'general' | 'pricing' | 'inventory' | 'specs' | 'variants' | 'logistics';

interface SpecDualFieldProps {
  label: string;
  fieldKey: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  ariaLabel?: string;
}

function SpecDualField({ label, fieldKey: _fieldKey, value, onChange, options, placeholder, ariaLabel }: SpecDualFieldProps) {
  const isCustomValue = Boolean(value && !options.includes(value));
  const [isManual, setIsManual] = useState<boolean>(isCustomValue);

  // If external value changed to a custom value, switch to manual view automatically
  useEffect(() => {
    if (value && !options.includes(value)) {
      setIsManual(true);
    }
  }, [value, options]);

  return (
    <div className="space-y-2">
      {/* Mode Switcher Tabs if options exist */}
      {options.length > 0 && (
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => setIsManual(false)}
              className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                !isManual
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-cyan-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Dropdown Presets
            </button>
            <button
              type="button"
              onClick={() => setIsManual(true)}
              className={`px-2 py-0.5 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                isManual
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-cyan-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Manual Input</span>
              {isCustomValue && <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
            </button>
          </div>
          {isCustomValue && (
            <span className="text-blue-600 dark:text-cyan-400 font-mono text-[9.5px]">Custom spec active</span>
          )}
        </div>
      )}

      {/* Control View: Dropdown OR Manual Input */}
      {!isManual && options.length > 0 ? (
        <div className="relative">
          <select
            value={options.includes(value) ? value : (value ? '__CUSTOM__' : '')}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__MANUAL__') {
                setIsManual(true);
              } else if (val === '__CUSTOM__') {
                // Keep existing custom value
              } else {
                onChange(val);
              }
            }}
            aria-label={ariaLabel || label}
            className="w-full bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer"
          >
            <option value="">-- Select {label} from dropdown --</option>
            {value && !options.includes(value) && (
              <option value="__CUSTOM__">Custom: {value}</option>
            )}
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value="__MANUAL__">✍️ Enter Custom Manual Value...</option>
          </select>
        </div>
      ) : (
        <div className="space-y-1.5">
          <input
            type="text"
            placeholder={placeholder || `Enter custom ${label}...`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-slate-400"
          />
          {options.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span className="text-[9.5px] font-bold text-slate-400">Quick Presets:</span>
              {options.slice(0, 4).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    onChange(opt);
                    setIsManual(false);
                  }}
                  className={`text-[9.5px] px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                    value === opt
                      ? 'bg-blue-600 text-white border-blue-600 font-bold'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-blue-400'
                  }`}
                >
                  {opt}
                </button>
              ))}
              {options.length > 4 && (
                <button
                  type="button"
                  onClick={() => setIsManual(false)}
                  className="text-[9.5px] text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer ml-1"
                >
                  View all in dropdown →
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface ProductEditorPageProps {
  mode: 'create' | 'edit';
  productId?: string;
  portal?: 'admin' | 'reseller';
  resellerCode?: string;
}

export function ProductEditorPage({ mode, productId, portal = 'admin', resellerCode }: ProductEditorPageProps) {
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const returnPath = portal === 'reseller' ? `/reseller/${resellerCode || 'comnet101'}/products` : '/admin/products';

  const [loading, setLoading] = useState(mode === 'edit');
  const [canonicalId, setCanonicalId] = useState<string>(productId || '');
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [brands, setBrands] = useState<Brand[]>(DEFAULT_BRANDS);
  const [resellers, setResellers] = useState<Reseller[]>([]);

  // Step-by-Step Workspace Tab Navigation
  const [activeTab, setActiveTab] = useState<TabKey>('general');
  const [activeSpecTab, setActiveSpecTab] = useState<string>(SPECIFICATION_GROUPS[0]?.id || 'core');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  // Local helper inputs
  const [tagInput, setTagInput] = useState('');
  const [collectionInput, setCollectionInput] = useState('');
  const [newOptionName, setNewOptionName] = useState('');
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);
  const [imageUrlError, setImageUrlError] = useState('');
  const [taxonomyError, setTaxonomyError] = useState('');
  const [taxonomyLoading, setTaxonomyLoading] = useState(true);
  const [taxonomyRetry, setTaxonomyRetry] = useState(0);
  const [productLoadRetry, setProductLoadRetry] = useState(0);

  // Studio 2.0 State Enhancements
  const [previewCurrency, setPreviewCurrency] = useState<keyof typeof FX_RATES>('AED');
  const [galleryUrlInput, setGalleryUrlInput] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number; fileName: string } | null>(null);
  const [imageActionNotice, setImageActionNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const generateRandomSku = useCallback((catId?: string) => {
    const prefixMap: Record<string, string> = {
      cat_laptops: 'LPT',
      cat_storage: 'SSD',
      cat_processors: 'CPU',
      cat_gpus: 'GPU',
      cat_motherboards: 'MBD',
      cat_ram: 'RAM',
      cat_psus: 'PSU',
      cat_servers: 'SRV',
      cat_networking: 'NET',
      cat_monitors: 'MON',
    };
    const code = prefixMap[catId || ''] || 'SKU';
    const randBuf = new Uint32Array(1);
    if (typeof window !== 'undefined' && window.crypto) {
      window.crypto.getRandomValues(randBuf);
    }
    const rand = 100000 + (randBuf[0] % 900000);
    return `NX-${code}-${rand}`;
  }, []);

  const generateRandomBarcode = useCallback(() => {
    const randBuf = new Uint32Array(1);
    if (typeof window !== 'undefined' && window.crypto) {
      window.crypto.getRandomValues(randBuf);
    }
    const rand = 100000000 + (randBuf[0] % 900000000);
    return `729${rand}`;
  }, []);

  // Form State: Clean, production initial state without hardcoded mock/seed data
  const [formData, setFormData] = useState<ProductFormData>({
    title: '',
    slug: '',
    sku: '',
    barcode: '',
    shortDescription: '',
    description: '',
    condition: 'Brand New (Factory Sealed)',
    warrantyYears: 1,
    warranty: '1 Year Manufacturer Warranty',
    price: 0,
    originalPrice: 0,
    costPrice: 0,
    discountPercentage: 0,
    chargeTax: true,
    unitPrice: 0,
    unitMeasure: 'unit',
    stock: 0,
    lowStockThreshold: 5,
    inventoryTracked: true,
    allowBackorder: false,
    warehouseLocation: '',
    locations: [],
    tieredPricing: [],
    targetMargin: 20,
    mapPrice: 0,
    weight: 0,
    dimensions: {
      length: 0,
      width: 0,
      height: 0,
      unit: 'cm',
    },
    hsCode: '',
    isPhysical: true,
    collections: [],
    tags: [],
    primaryImage: '',
    images: [],
    sellerType: portal === 'reseller' ? 'RESELLER' : 'ADMIN',
    resellerId: '',
    resellerName: '',
    resellerCode: resellerCode || '',
    categoryId: '',
    categoryName: '',
    brandId: '',
    brandName: '',
    socket: '',
    tdp: 0,
    formFactor: '',
    specifications: {},
    customSpecs: [],
    hasVariants: false,
    variantOptions: [],
    variants: [],
    status: 'ACTIVE',
  });

  // Automatically initialize clean unique SKU & Barcode for new hardware SKU
  useEffect(() => {
    if (mode === 'create' && !formData.sku) {
      setFormData(prev => ({
        ...prev,
        sku: generateRandomSku(),
        barcode: generateRandomBarcode(),
      }));
    }
  }, [mode, generateRandomSku, generateRandomBarcode]);

  // Load taxonomies & product
  useEffect(() => {
    let cancelled = false;
    const fetchTaxonomies = async () => {
      setTaxonomyLoading(true);
      setTaxonomyError('');
      try {
        const fetchOpts = token ? { token } : {};
        const [catRes, brandRes, resellerRes] = await Promise.all([
          ApiClient.get<Category[]>('/admin/categories', fetchOpts)
            .catch(() => ApiClient.get<Category[]>('/products/categories')),
          ApiClient.get<Brand[]>('/admin/brands', fetchOpts)
            .catch(() => ApiClient.get<Brand[]>('/products/brands')),
          token
            ? ApiClient.get<Reseller[]>('/admin/resellers', { token }).catch(() => [])
            : Promise.resolve([]),
        ]);

        if (cancelled) return;
        if (catRes && Array.isArray(catRes)) setCategories(catRes);
        if (brandRes && Array.isArray(brandRes)) setBrands(brandRes);
        if (resellerRes && Array.isArray(resellerRes)) setResellers(resellerRes);
      } catch (err) {
        if (!cancelled) setTaxonomyError('Could not load categories and brands. Please retry.');
      } finally {
        if (!cancelled) setTaxonomyLoading(false);
      }
    };

    fetchTaxonomies();
    return () => { cancelled = true; };
  }, [token, taxonomyRetry]);

  useEffect(() => {
    if (mode === 'edit' && productId) {
      // Resolve auth token — prefer context token, fall back to localStorage
      const effectiveToken = token || (typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null);
      // If auth is still loading and no token is in storage yet, wait for hydration
      if (!effectiveToken && authLoading) {
        setLoading(true);
        return;
      }

      let cancelled = false;
      const loadProduct = async () => {
        setLoading(true);
        setFormError('');
        try {
          const fetchOpts = effectiveToken ? { token: effectiveToken } : {};

          let rawData: any = null;
          try {
            rawData = await ApiClient.get(`/admin/products/${productId}`, fetchOpts);
          } catch (adminErr) {
            console.warn('[ProductEditor] /admin/products lookup failed, attempting fallback to public endpoint:', adminErr);
            try {
              rawData = await ApiClient.get(`/products/${productId}`, fetchOpts);
            } catch (pubErr) {
              console.error('[ProductEditor] Both admin and public lookups failed:', pubErr);
            }
          }

          if (cancelled) return;

          // Unpack product: handles { product: ... }, { data: ... }, or direct Product object
          const product: Product | null = rawData?.product
            ? rawData.product
            : (rawData?.data?.product ? rawData.data.product : (rawData?.data ? rawData.data : rawData));

          if (!product || (!product.title && !product.name)) {
            setFormError('Failed to load product details. The SKU may not exist or the service is temporarily unavailable.');
            return;
          }

          if (product.id) {
            setCanonicalId(product.id);
          }

          const loadedSpecs: Record<string, string> = { ...(product.specifications || product.specs || {}) };
          const standardKeys = new Set<string>(SPECIFICATION_FIELDS as readonly string[]);
          const customSpecsList: { key: string; value: string }[] = [];

          Object.entries(loadedSpecs).forEach(([k, v]) => {
            if (!standardKeys.has(k) && typeof v === 'string') {
              customSpecsList.push({ key: k, value: String(v) });
            }
          });

          const origP = product.originalPrice || product.compareAtPrice || product.price || 0;
          const computedDiscount = (origP > (product.price || 0) && origP > 0)
            ? Math.round(((origP - product.price) / origP) * 100)
            : 0;
          const cond = loadedSpecs['Condition'] || (product as any).condition || product.specs?.condition || 'Brand New (Factory Sealed)';
          const war = product.warranty || loadedSpecs['Warranty'] || '3 Years Official Manufacturer Warranty';

          const prodLocations = product.locations && product.locations.length > 0
            ? product.locations.map(w => ({
              locationId: w.locationId,
              locationName: w.locationName,
              city: w.city || 'Dubai, UAE',
              quantity: w.quantity || 0,
              available: w.available ?? w.quantity ?? 0,
              committed: w.committed ?? 0,
              unavailable: w.unavailable ?? 0,
              onHand: w.onHand ?? w.quantity ?? 0,
            }))
            : WAREHOUSE_LOCATIONS.map(w => ({
              locationId: w.id,
              locationName: w.name,
              city: w.city,
              quantity: w.id === 'loc_dxb_main' ? (product.stock || 0) : 0,
              available: w.id === 'loc_dxb_main' ? (product.stock || 0) : 0,
              committed: 0,
              unavailable: 0,
              onHand: w.id === 'loc_dxb_main' ? (product.stock || 0) : 0,
            }));

          const prodImages = product.images && product.images.length > 0
            ? product.images
            : [product.primaryImage || product.thumbnail || DEFAULT_FALLBACK_IMAGE].filter(Boolean);

          const effectiveImages = prodImages.length > 0 ? prodImages : [DEFAULT_FALLBACK_IMAGE];
          const primaryImg = product.primaryImage || product.thumbnail || effectiveImages[0] || DEFAULT_FALLBACK_IMAGE;

          setFormData({
            title: product.title || product.name || '',
            slug: product.slug || '',
            sku: product.sku || '',
            barcode: product.barcode || '',
            shortDescription: product.shortDescription || '',
            description: product.description || '',
            condition: cond,
            warrantyYears: product.specs?.warrantyYears || 3,
            warranty: war,
            price: Number(product.price) || 0,
            originalPrice: Number(origP) || 0,
            costPrice: product.costPrice ? Number(product.costPrice) : Math.round((Number(product.price) || 0) * 0.8),
            discountPercentage: product.discountPercentage !== undefined ? Number(product.discountPercentage) : computedDiscount,
            chargeTax: product.chargeTax !== false,
            unitPrice: product.unitPrice ? Number(product.unitPrice) : Number(product.price) || 0,
            unitMeasure: product.unitMeasure || 'unit',
            stock: Number(product.stock) || 0,
            lowStockThreshold: product.lowStockThreshold ? Number(product.lowStockThreshold) : 5,
            inventoryTracked: product.inventoryTracked !== false,
            allowBackorder: Boolean(product.allowBackorder),
            warehouseLocation: product.locations?.[0]?.locationId || 'loc_dxb_main',
            locations: prodLocations,
            weight: product.weight ? Number(product.weight) : 1.5,
            dimensions: product.dimensions || { length: 30, width: 20, height: 5, unit: 'cm' },
            hsCode: product.hsCode || '8471.30.01',
            isPhysical: product.isPhysical !== false,
            collections: product.collections && product.collections.length > 0 ? product.collections : (product.categoryName ? [product.categoryName] : ['Laptops']),
            tags: product.tags && product.tags.length > 0 ? product.tags : ['Hardware'],
            primaryImage: primaryImg,
            images: effectiveImages,
            sellerType: product.sellerType || 'ADMIN',
            resellerId: product.resellerId || '',
            resellerName: product.resellerName || '',
            resellerCode: product.resellerCode || '',
            categoryId: product.categoryId || '',
            categoryName: product.categoryName || '',
            brandId: product.brandId || '',
            brandName: product.brandName || '',
            socket: product.specs?.socket || loadedSpecs['Socket Type'] || 'LGA1700',
            tdp: product.specs?.tdp || 125,
            formFactor: product.specs?.formFactor || loadedSpecs['Form Factor'] || 'ATX',
            specifications: loadedSpecs,
            customSpecs: customSpecsList,
            hasVariants: Boolean(product.hasVariants),
            variantOptions: product.variantOptions || [
              { name: 'RAM', values: ['16GB', '32GB'] },
              { name: 'Storage', values: ['512GB SSD', '1TB SSD'] },
            ],
            variants: product.variants || [],
            status: ((product as any).status as any) || (product.isActive ? 'ACTIVE' : 'DRAFT'),
          });
        } catch (err: any) {
          if (!cancelled) setFormError(err.message || 'Failed to load product details.');
        } finally {
          if (!cancelled) setLoading(false);
        }
      };

      loadProduct();
      return () => { cancelled = true; };
    }
  }, [mode, productId, token, authLoading, productLoadRetry]);

  // Margin & Markup calculations
  const profitMetrics = useMemo(() => {
    const cost = Number(formData.costPrice) || 0;
    const price = Number(formData.price) || 0;
    if (price <= 0) return { profit: 0, margin: 0, markup: 0 };
    const profit = price - cost;
    const margin = Math.round((profit / price) * 100);
    const markup = cost > 0 ? Math.round((profit / cost) * 100) : 100;
    return { profit, margin, markup };
  }, [formData.costPrice, formData.price]);

  // Volumetric weight calculations (cm / 5000)
  const volumetricMetrics = useMemo(() => {
    const { length, width, height, unit } = formData.dimensions;
    if (!length || !width || !height) return { volWeight: 0, billableWeight: formData.weight || 0 };
    const divisor = unit === 'in' ? 166 : 5000;
    const vol = (length * width * height) / divisor;
    const roundedVol = Math.round(vol * 100) / 100;
    const actual = formData.weight || 0;
    const billable = Math.max(roundedVol, actual);
    return { volWeight: roundedVol, billableWeight: billable };
  }, [formData.dimensions, formData.weight]);

  const configuredSpecsCount = useMemo(() => {
    return Object.keys(formData.specifications).filter(k => Boolean(formData.specifications[k])).length + formData.customSpecs.length;
  }, [formData.specifications, formData.customSpecs]);

  // Completeness score
  const completeness = useMemo(() => {
    const checks = [
      { id: 'title', label: 'Product Model Name', passed: formData.title.trim().length >= 4 },
      { id: 'sku', label: 'Unique Base SKU', passed: Boolean(formData.sku.trim()) },
      { id: 'price', label: 'Commercial Price & Cost', passed: formData.price > 0 && formData.costPrice > 0 },
      ...(portal !== 'admin'
        ? [{ id: 'stock', label: 'Regional Stock Allocation', passed: formData.stock > 0 || !formData.inventoryTracked }]
        : []),
      { id: 'image', label: 'High-Res Product Asset', passed: Boolean(formData.primaryImage) },
      { id: 'specs', label: 'Hardware Specifications', passed: configuredSpecsCount >= 4 },
      { id: 'shipping', label: 'Dimensions & HS Code', passed: Boolean(formData.hsCode) && formData.dimensions.length > 0 },
    ];
    const passedCount = checks.filter(c => c.passed).length;
    const percentage = Math.round((passedCount / checks.length) * 100);
    return { checks, passedCount, total: checks.length, percentage };
  }, [formData, configuredSpecsCount, portal]);

  // Tag & Collection Helpers
  const handleAddTag = (tagToAdd: string) => {
    const clean = tagToAdd.trim().replace(/^#/, '');
    if (!clean) return;
    if (!formData.tags.includes(clean)) {
      setFormData(prev => ({ ...prev, tags: [...prev.tags, clean] }));
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData(prev => ({ ...prev, tags: prev.tags.filter(t => t !== tagToRemove) }));
  };

  const handleAddCollection = (colToAdd: string) => {
    const clean = colToAdd.trim();
    if (!clean) return;
    if (!formData.collections.includes(clean)) {
      setFormData(prev => ({ ...prev, collections: [...prev.collections, clean] }));
    }
    setCollectionInput('');
  };

  const handleRemoveCollection = (colToRemove: string) => {
    setFormData(prev => ({ ...prev, collections: prev.collections.filter(c => c !== colToRemove) }));
  };

  // Spec Field Updates
  const handleSpecChange = (key: string, value: string) => {
    setFormData(prev => {
      const updatedSpecs = { ...prev.specifications, [key]: value };
      const updates: Partial<ProductFormData> = { specifications: updatedSpecs };

      if (key === 'Socket Type') updates.socket = value;
      if (key === 'Form Factor' || key === 'Computer Form Factor') updates.formFactor = value;
      if (key === 'Power Supply Wattage') {
        const match = value.match(/\d+/);
        if (match) updates.tdp = parseInt(match[0], 10);
      }
      if (key === 'Warranty') {
        const match = value.match(/(\d+)\s*Year/i);
        if (match) updates.warrantyYears = parseInt(match[1], 10);
        updates.warranty = value;
      }
      if (key === 'Condition') updates.condition = value;

      return { ...prev, ...updates };
    });
  };

  const handleAddCustomSpec = () => {
    setFormData(prev => ({
      ...prev,
      customSpecs: [...prev.customSpecs, { key: '', value: '' }],
    }));
  };

  const handleCustomSpecChange = (index: number, field: 'key' | 'value', val: string) => {
    setFormData(prev => {
      const list = [...prev.customSpecs];
      list[index] = { ...list[index], [field]: val };
      return { ...prev, customSpecs: list };
    });
  };

  const handleRemoveCustomSpec = (index: number) => {
    setFormData(prev => ({
      ...prev,
      customSpecs: prev.customSpecs.filter((_, i) => i !== index),
    }));
  };

  // Variant Option Definition Helpers
  const handleAddOptionName = () => {
    if (!newOptionName.trim()) return;
    const name = newOptionName.trim();
    if (formData.variantOptions.some(o => o.name.toLowerCase() === name.toLowerCase())) {
      setFormError('An option with this name already exists.');
      return;
    }
    setFormData(prev => ({
      ...prev,
      variantOptions: [...prev.variantOptions, { name, values: [] }],
    }));
    setNewOptionName('');
  };

  const handleAddOptionValue = (optionIndex: number, val: string) => {
    const clean = val.trim();
    if (!clean) return;
    setFormData(prev => {
      const options = [...prev.variantOptions];
      if (!options[optionIndex].values.includes(clean)) {
        options[optionIndex] = {
          ...options[optionIndex],
          values: [...options[optionIndex].values, clean],
        };
      }
      return { ...prev, variantOptions: options };
    });
  };

  const handleRemoveOptionValue = (optionIndex: number, valToRemove: string) => {
    setFormData(prev => {
      const options = [...prev.variantOptions];
      options[optionIndex] = {
        ...options[optionIndex],
        values: options[optionIndex].values.filter(v => v !== valToRemove),
      };
      return { ...prev, variantOptions: options };
    });
  };

  const handleRemoveOptionGroup = (optionIndex: number) => {
    setFormData(prev => ({
      ...prev,
      variantOptions: prev.variantOptions.filter((_, i) => i !== optionIndex),
    }));
  };

  // Cartesian Combination Generator
  const handleGenerateVariants = () => {
    const validOptions = formData.variantOptions.filter(o => o.values.length > 0);
    if (validOptions.length === 0) {
      setFormError('Please define at least one variant option with values (e.g. RAM, Storage).');
      return;
    }

    const cartesian = (arrays: string[][]): string[][] => {
      return arrays.reduce<string[][]>(
        (acc, curr) => acc.flatMap(c => curr.map(n => [...c, n])),
        [[]]
      );
    };

    const valueArrays = validOptions.map(o => o.values);
    const combinations = cartesian(valueArrays);

    const generated: ProductVariant[] = combinations.map((combo, idx) => {
      const titleSuffix = combo.join(' / ');
      const optionMap: Record<string, string> = {};
      validOptions.forEach((opt, oIdx) => {
        optionMap[opt.name] = combo[oIdx];
      });

      const cleanBaseSku = formData.sku.trim() || 'SKU';
      const cleanComboSlug = combo
        .map(c => c.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())
        .join('-');
      const variantSku = `${cleanBaseSku}-${cleanComboSlug}`;
      const barcodeRand = `729${getSecureRandomInt(100000000, 1000000000)}`;

      return {
        id: `var_${Date.now()}_${idx}`,
        title: `${formData.title.trim() || 'Hardware SKU'} - ${titleSuffix}`,
        sku: variantSku,
        barcode: barcodeRand,
        price: Number(formData.price) || 0,
        compareAtPrice: formData.originalPrice ? Number(formData.originalPrice) : undefined,
        costPrice: formData.costPrice ? Number(formData.costPrice) : undefined,
        stock: Math.max(0, Math.floor((formData.stock || 20) / combinations.length)),
        options: optionMap,
        weight: formData.weight,
        chargeTax: formData.chargeTax,
      };
    });

    setFormData(prev => ({
      ...prev,
      hasVariants: true,
      variants: generated,
    }));
  };

  const handleUpdateVariant = (index: number, fields: Partial<ProductVariant>) => {
    setFormData(prev => {
      const updated = [...prev.variants];
      updated[index] = { ...updated[index], ...fields };
      const totalStock = updated.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
      return { ...prev, variants: updated, stock: totalStock };
    });
  };

  const handleDeleteVariant = (index: number) => {
    setFormData(prev => {
      const updated = prev.variants.filter((_, i) => i !== index);
      const totalStock = updated.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
      return {
        ...prev,
        variants: updated,
        stock: totalStock,
        hasVariants: updated.length > 0,
      };
    });
  };

  // Warehouse Multi-Location Stock & Bin Tracking
  const handleLocationStockChange = (
    locIndex: number,
    field: 'available' | 'committed' | 'unavailable',
    val: number
  ) => {
    setFormData(prev => {
      const list = [...prev.locations];
      const target = { ...list[locIndex], [field]: Math.max(0, val) };
      target.onHand = target.available + target.committed + target.unavailable;
      target.quantity = target.available;
      list[locIndex] = target;

      const totalAvailable = list.reduce((acc, l) => acc + l.available, 0);

      return {
        ...prev,
        locations: list,
        stock: totalAvailable,
      };
    });
  };

  const handleLocationBinChange = (locIndex: number, binLocation: string) => {
    setFormData(prev => {
      const list = [...prev.locations];
      list[locIndex] = { ...list[locIndex], binLocation };
      return { ...prev, locations: list };
    });
  };

  const handleLocationSafetyStockChange = (locIndex: number, safetyStock: number) => {
    setFormData(prev => {
      const list = [...prev.locations];
      list[locIndex] = { ...list[locIndex], safetyStock: Math.max(0, safetyStock) };
      return { ...prev, locations: list };
    });
  };

  const handleSmartStockDistribution = (strategy: 'consolidate_jafza' | 'even' | 'ratio_70_10' | 'clear') => {
    setFormData(prev => {
      const baseTotal = prev.stock > 0 ? prev.stock : 40;
      let list = [...prev.locations];

      if (strategy === 'consolidate_jafza') {
        list = list.map(l => ({
          ...l,
          available: l.locationId === 'loc_dxb_main' ? baseTotal : 0,
          committed: 0,
          unavailable: 0,
          onHand: l.locationId === 'loc_dxb_main' ? baseTotal : 0,
          quantity: l.locationId === 'loc_dxb_main' ? baseTotal : 0,
        }));
      } else if (strategy === 'even') {
        const perHub = Math.floor(baseTotal / list.length);
        const remainder = baseTotal % list.length;
        list = list.map((l, idx) => {
          const qty = idx === 0 ? perHub + remainder : perHub;
          return {
            ...l,
            available: qty,
            committed: 0,
            unavailable: 0,
            onHand: qty,
            quantity: qty,
          };
        });
      } else if (strategy === 'ratio_70_10') {
        const jafzaQty = Math.round(baseTotal * 0.7);
        const remaining = baseTotal - jafzaQty;
        const otherHubsCount = Math.max(1, list.length - 1);
        const perOther = Math.floor(remaining / otherHubsCount);
        list = list.map((l, idx) => {
          const qty = idx === 0 ? jafzaQty : perOther;
          return {
            ...l,
            available: qty,
            committed: 0,
            unavailable: 0,
            onHand: qty,
            quantity: qty,
          };
        });
      } else if (strategy === 'clear') {
        list = list.map(l => ({
          ...l,
          available: 0,
          committed: 0,
          unavailable: 0,
          onHand: 0,
          quantity: 0,
        }));
      }

      const totalAvailable = list.reduce((acc, l) => acc + l.available, 0);
      return {
        ...prev,
        locations: list,
        stock: totalAvailable,
      };
    });
  };

  // Multi-Asset Gallery Handlers
  const uploadSingleFile = async (file: File, replaceAssetId?: string): Promise<string | null> => {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const validExts = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
    if (!validTypes.includes(file.type.toLowerCase()) && !validExts.includes(ext)) {
      const msg = 'Please select a valid image file (PNG, JPG, WEBP, or GIF).';
      setImageUrlError(msg);
      setImageActionNotice({ type: 'error', message: msg });
      return null;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = `"${file.name}" exceeds the 5 MB limit.`;
      setImageUrlError(msg);
      setImageActionNotice({ type: 'error', message: msg });
      return null;
    }

    const optimizedFile = await convertImageFileToWebP(file);
    if (optimizedFile.size > 4.5 * 1024 * 1024) {
      const msg = `"${file.name}" is still too large after optimization (${(optimizedFile.size / (1024 * 1024)).toFixed(1)} MB). Maximum upload size is 4.5 MB.`;
      setImageUrlError(msg);
      setImageActionNotice({ type: 'error', message: msg });
      return null;
    }
    const uploadFormData = new FormData();
    uploadFormData.append('file', optimizedFile);

    const effectiveToken = token || (typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null);
    const targetId = canonicalId || productId;
    const uploadUrl = targetId && mode === 'edit'
      ? `/api/upload?productId=${encodeURIComponent(targetId)}${replaceAssetId ? `&replaceAssetId=${encodeURIComponent(replaceAssetId)}` : ''}`
      : '/api/upload';
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {},
      body: uploadFormData,
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.url) {
      const message = data?.error?.message || data?.message || `Image upload failed (${res.status}). Please try again.`;
      throw new Error(message);
    }
    return String(data.url);
  };

  const handleFileUpload = async (files: File[] | File, asCover: boolean = true) => {
    const list = Array.isArray(files) ? files : [files];
    if (list.length === 0) return;

    setIsUploading(true);
    setImageUrlError('');
    setImageActionNotice(null);

    const uploaded: string[] = [];
    let lastError = '';
    try {
      for (let i = 0; i < list.length; i += 1) {
        const file = list[i];
        setUploadProgress({ current: i + 1, total: list.length, fileName: file.name });
        try {
          const primaryGridFsMatch = asCover
            ? String(formData.primaryImage || '').match(/^\/api\/upload\/([a-f0-9]{24})$/i)
            : null;
          const url = await uploadSingleFile(file, primaryGridFsMatch?.[1]);
          if (url) uploaded.push(url);
        } catch (err: any) {
          lastError = err?.message || `Failed to upload "${file.name}".`;
          setImageUrlError(lastError);
          setImageActionNotice({ type: 'error', message: lastError });
        }
      }

      if (uploaded.length > 0) {
        const cleanExisting = formData.images.filter(img => !isPlaceholderImageUrl(img));
        let merged = [...cleanExisting];
        for (const url of uploaded) {
          if (!merged.includes(url)) merged.push(url);
        }
        if (asCover) {
          const oldPrimaryMatch = String(formData.primaryImage || '').match(/^\/api\/upload\/([a-f0-9]{24})$/i);
          if (oldPrimaryMatch?.[1]) {
            const oldPrimaryUrl = formData.primaryImage;
            merged = merged.map(url => url === oldPrimaryUrl ? uploaded[0] : url);
          }
        }
        const nextPrimary = asCover
          ? uploaded[0]
          : (formData.primaryImage && !isPlaceholderImageUrl(formData.primaryImage) ? formData.primaryImage : merged[0] || '');
        const nextImages = nextPrimary
          ? [nextPrimary, ...merged.filter(u => u !== nextPrimary)]
          : merged;
        setFormData(prev => ({
          ...prev,
          primaryImage: nextPrimary,
          thumbnail: nextPrimary || (prev as any).thumbnail,
          image: nextPrimary || (prev as any).image,
          images: nextImages,
        }));
        setFailedPreviewUrl(null);
        const saved = (nextPrimary || nextImages.length > 0)
          ? await persistImageFields(nextPrimary, nextImages)
          : true;
        if (saved && !lastError) {
          setImageActionNotice({ type: 'success', message: `${uploaded.length} image${uploaded.length > 1 ? 's' : ''} uploaded${mode === 'edit' ? ' and saved' : ''}.` });
        }
      }
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent, isCoverAsset: boolean = true) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(Array.from(e.dataTransfer.files), isCoverAsset);
    }
  };

  async function persistImageFields(nextPrimary: string, nextImages: string[]): Promise<boolean> {
    if (mode !== 'edit') return true;
    const targetId = canonicalId || productId;
    if (!targetId) return false;
    const effectiveToken = token || (typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null);
    const payload = {
      primaryImage: nextPrimary || '',
      thumbnail: nextPrimary || '',
      image: nextPrimary || '',
      images: nextImages,
    };
    const endpoint = portal === 'reseller'
      ? `/reseller/products/${targetId}`
      : `/admin/products/${targetId}`;
    try {
      await ApiClient.put(endpoint, payload, effectiveToken ? { token: effectiveToken } : {});
      setImageActionNotice({ type: 'success', message: 'Gallery changes saved.' });
      return true;
    } catch (err: any) {
      setImageActionNotice({ type: 'error', message: err?.message || 'Failed to save gallery changes.' });
      return false;
    }
  }

  const handleAddGalleryImage = (urlToAdd: string, _setAsCover: boolean = true) => {
    const safe = productImageUrl(urlToAdd);
    if (!safe) {
      setImageUrlError('Enter a valid image URL (e.g. direct HTTPS URL or /images/... path).');
      return;
    }
    setImageUrlError('');
    const cleanExisting = formData.images.filter(img => img !== safe && !isPlaceholderImageUrl(img));
    const newImages = [safe, ...cleanExisting];
    const nextPrimary = safe;
    setFormData(prev => ({ ...prev, primaryImage: nextPrimary, thumbnail: nextPrimary, image: nextPrimary, images: newImages }));
    setFailedPreviewUrl(null);
    setGalleryUrlInput('');
    void persistImageFields(nextPrimary, newImages);
  };

  const handleRemoveGalleryImage = async (indexToRemove: number) => {
    const targetUrl = formData.images[indexToRemove];
    const newImages = formData.images.filter((_, i) => i !== indexToRemove);
    let newPrimary = formData.primaryImage;
    if (newPrimary === targetUrl || !newPrimary || isPlaceholderImageUrl(newPrimary)) {
      newPrimary = newImages[0] || '';
    }
    setFormData(prev => ({ ...prev, images: newImages, primaryImage: newPrimary, thumbnail: newPrimary, image: newPrimary }));
    setFailedPreviewUrl(null);
    if (mode === 'edit' && /^\/api\/upload\/[a-f0-9]{24}$/i.test(targetUrl)) {
      const effectiveToken = token || (typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null);
      await fetch('/api/upload', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
        },
        body: JSON.stringify({ url: targetUrl, productId: canonicalId || productId }),
      }).catch(() => undefined);
    }
    await persistImageFields(newPrimary, newImages);
  };

  const handleSetPrimaryImage = (index: number) => {
    const selectedUrl = formData.images[index];
    if (!selectedUrl) return;
    const otherImages = formData.images.filter((_, i) => i !== index);
    const nextImages = [selectedUrl, ...otherImages];
    setFormData(prev => ({ ...prev, primaryImage: selectedUrl, thumbnail: selectedUrl, image: selectedUrl, images: nextImages }));
    setFailedPreviewUrl(null);
    void persistImageFields(selectedUrl, nextImages);
  };

  const handleMoveImage = (index: number, direction: 'left' | 'right') => {
    setFormData(prev => {
      const targetIndex = direction === 'left' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.images.length) return prev;
      const newImages = [...prev.images];
      const temp = newImages[index];
      newImages[index] = newImages[targetIndex];
      newImages[targetIndex] = temp;
      const newPrimary = newImages[0] || prev.primaryImage;
      const next = {
        ...prev,
        images: newImages,
        primaryImage: newPrimary,
      };
      void persistImageFields(next.primaryImage, next.images);
      return next;
    });
  };

  // Target Margin & B2B Tiered Volume Pricing Handlers

  const handleUpdateTierPrice = (tierIndex: number, discountPercent: number) => {
    setFormData(prev => {
      const baseP = Number(prev.price) || 0;
      const currentTiers = prev.tieredPricing || [];
      const updated = [...currentTiers];
      const unitP = Math.round(baseP * (1 - discountPercent / 100));
      updated[tierIndex] = { ...updated[tierIndex], discountPercent, unitPrice: unitP };
      return { ...prev, tieredPricing: updated };
    });
  };

  // Variant Engine Batch Controls
  const handleBatchVariantPrice = () => {
    const basePrice = Number(formData.price) || 0;
    const baseCost = Number(formData.costPrice) || 0;
    setFormData(prev => ({
      ...prev,
      variants: prev.variants.map(v => ({
        ...v,
        price: basePrice,
        costPrice: baseCost,
      })),
    }));
  };

  const handleBatchVariantStock = (uniformStock: number) => {
    setFormData(prev => {
      const updated = prev.variants.map(v => ({
        ...v,
        stock: uniformStock,
      }));
      const totalStock = updated.reduce((sum, v) => sum + v.stock, 0);
      return {
        ...prev,
        variants: updated,
        stock: totalStock,
      };
    });
  };

  const handleBatchVariantMarkup = (markupPercent: number) => {
    setFormData(prev => ({
      ...prev,
      variants: prev.variants.map(v => ({
        ...v,
        price: Math.round(v.price * (1 + markupPercent / 100)),
      })),
    }));
  };

  // Save / Publish
  const handleSaveProduct = async (statusOverride?: 'ACTIVE' | 'DRAFT') => {
    setFormError('');
    setSuccessNotice('');

    if (!formData.title.trim()) {
      setFormError('Product title is required.');
      return;
    }
    if (!formData.sku.trim()) {
      setFormError('Base SKU is required.');
      return;
    }
    if (Number(formData.price) <= 0) {
      setFormError('Please provide a valid commercial selling price greater than 0.');
      return;
    }

    if (!formData.categoryId?.trim()) {
      setFormError('Select a hardware category before saving.');
      return;
    }
    if (formData.primaryImage && !productImageUrl(formData.primaryImage)) {
      setFormError('The cover image must use a valid HTTPS image URL.');
      return;
    }

    setIsSubmitting(true);
    try {
      const finalSpecs: Record<string, string> = { ...formData.specifications };
      formData.customSpecs.forEach(cs => {
        if (cs.key.trim() && cs.value.trim()) {
          finalSpecs[cs.key.trim()] = cs.value.trim();
        }
      });

      const selectedCategory = categories.find(c => c.id === formData.categoryId);
      const selectedBrand = brands.find(b => b.id === formData.brandId);
      const finalStatus = statusOverride || formData.status;

      const matchedPartner = resellers.find(r => r.id === formData.resellerId);
      const isPartner = formData.sellerType === 'RESELLER';
      const selectedHub = WAREHOUSE_LOCATIONS[0];
      const stockVal = Number(formData.stock) || 0;

      const effectiveId = canonicalId || productId;

      const payload: Partial<Product> = {
        id: effectiveId || undefined,
        title: formData.title.trim(),
        name: formData.title.trim(),
        slug: formData.slug.trim() || formData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        sku: formData.sku.trim(),
        barcode: formData.barcode.trim() || undefined,
        shortDescription: formData.shortDescription.trim() || undefined,
        description: formData.description.trim(),
        price: Number(formData.price),
        originalPrice: formData.originalPrice ? Number(formData.originalPrice) : undefined,
        compareAtPrice: formData.originalPrice ? Number(formData.originalPrice) : undefined,
        costPrice: formData.costPrice ? Number(formData.costPrice) : undefined,
        discountPercentage: formData.discountPercentage ? Number(formData.discountPercentage) : 0,
        chargeTax: formData.chargeTax !== false,
        unitPrice: formData.unitPrice ? Number(formData.unitPrice) : undefined,
        unitMeasure: formData.unitMeasure || undefined,
        stock: stockVal,
        lowStockThreshold: Number(formData.lowStockThreshold) || 5,
        inventoryTracked: formData.inventoryTracked !== false,
        allowBackorder: Boolean(formData.allowBackorder),
        weight: formData.weight ? Number(formData.weight) : undefined,
        dimensions: formData.dimensions,
        hsCode: formData.hsCode?.trim() || undefined,
        isPhysical: formData.isPhysical !== false,
        collections: formData.collections,
        tags: formData.tags,
        primaryImage: (formData.primaryImage || formData.images[0] || DEFAULT_FALLBACK_IMAGE),
        thumbnail: (formData.primaryImage || formData.images[0] || DEFAULT_FALLBACK_IMAGE),
        image: (formData.primaryImage || formData.images[0] || DEFAULT_FALLBACK_IMAGE),
        images: (() => {
          const cover = formData.primaryImage || formData.images[0] || '';
          const rest = formData.images.filter(img => img && img !== cover && !isPlaceholderImageUrl(img));
          const list = cover ? [cover, ...rest] : rest;
          return list.length > 0 ? list : [DEFAULT_FALLBACK_IMAGE];
        })(),
        categoryId: formData.categoryId,
        categoryName: selectedCategory?.name || formData.categoryName || 'Hardware',
        brandId: formData.brandId,
        brandName: selectedBrand?.name || formData.brandName || 'NexTech',
        sellerType: formData.sellerType,
        resellerId: isPartner ? (formData.resellerId || undefined) : undefined,
        resellerName: isPartner ? (matchedPartner?.displayName || matchedPartner?.businessName || formData.resellerName || undefined) : undefined,
        resellerCode: isPartner ? (matchedPartner?.resellerCode || formData.resellerCode || undefined) : undefined,
        locations: formData.locations && formData.locations.length > 0 ? formData.locations : [
          {
            locationId: selectedHub.id,
            locationName: selectedHub.name,
            city: selectedHub.city,
            quantity: stockVal,
            available: stockVal,
            committed: 0,
            unavailable: 0,
            onHand: stockVal,
          },
        ],
        specifications: finalSpecs,
        specs: {
          socket: formData.socket || finalSpecs['Socket Type'] || undefined,
          tdp: formData.tdp ? Number(formData.tdp) : undefined,
          formFactor: formData.formFactor || finalSpecs['Form Factor'] || undefined,
          warrantyYears: Number(formData.warrantyYears || 3),
          condition: formData.condition,
          ...finalSpecs,
        },
        warranty: formData.warranty || finalSpecs['Warranty'] || `${formData.warrantyYears} Years Official Warranty`,
        hasVariants: Boolean(formData.hasVariants),
        variantOptions: formData.hasVariants ? formData.variantOptions : [],
        variants: formData.hasVariants ? formData.variants.map((v, i) => ({
          ...v,
          id: v.id || `var_${Date.now()}_${i}`,
          sku: v.sku.trim(),
          barcode: v.barcode?.trim() || undefined,
          title: v.title.trim(),
          price: Number(v.price),
          compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : undefined,
          costPrice: v.costPrice ? Number(v.costPrice) : undefined,
          stock: Number(v.stock) || 0,
          weight: v.weight ? Number(v.weight) : undefined,
          chargeTax: v.chargeTax !== false,
        })) : [],
        status: finalStatus,
        isActive: finalStatus === 'ACTIVE',
      };

      const effectiveToken = token || (typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null);
      const authOpts = effectiveToken ? { token: effectiveToken } : {};
      if (portal === 'reseller') {
        const endpoint = mode === 'edit' && effectiveId ? `/reseller/products/${effectiveId}` : '/reseller/products';
        if (mode === 'edit' && effectiveId) {
          await ApiClient.put(endpoint, payload, authOpts);
          setSuccessNotice('Hardware SKU successfully updated and resubmitted for Admin review.');
        } else {
          await ApiClient.post(endpoint, payload, authOpts);
          setSuccessNotice('Hardware SKU successfully submitted to Admin verification queue (PENDING_APPROVAL).');
        }
      } else {
        if (mode === 'edit' && effectiveId) {
          await ApiClient.put(`/admin/products/${effectiveId}`, payload, authOpts);
          setSuccessNotice('Hardware SKU successfully updated and synchronized across regional catalogs.');
        } else {
          await ApiClient.post('/admin/products', payload, authOpts);
          setSuccessNotice('New Hardware SKU successfully created and activated in catalog.');
        }
      }

      setTimeout(() => {
        router.refresh();
        router.push(returnPath);
      }, 1200);
    } catch (err: any) {
      setFormError(err.message || 'Failed to save hardware product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (!imageActionNotice) return;
    const timer = window.setTimeout(() => setImageActionNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [imageActionNotice]);

  // Keyboard shortcut: Ctrl+S / ⌘S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSaveProduct();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [formData]);

  // Prevent admin from being stuck on inventory tab
  useEffect(() => {
    if (portal === 'admin' && activeTab === 'inventory') {
      setActiveTab('general');
    }
  }, [portal, activeTab]);

  const TABS = [
    { id: 'general' as TabKey, label: 'Overview & Media', icon: Package },
    { id: 'pricing' as TabKey, label: 'Pricing & Financials', icon: DollarSign },
    ...(portal !== 'admin'
      ? [{ id: 'inventory' as TabKey, label: 'Warehousing & Stock', icon: Warehouse }]
      : []),
    { id: 'specs' as TabKey, label: 'Technical Specs', icon: null as any },
    { id: 'variants' as TabKey, label: 'Multi-SKU Variants', icon: Sparkles },
    { id: 'logistics' as TabKey, label: 'Logistics & Compliance', icon: Truck },
  ];

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-4">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
        <div className="text-sm font-bold text-slate-600 dark:text-slate-400">
          Loading Hardware SKU Specifications...
        </div>
      </div>
    );
  }

  // If in edit mode and product failed to load (blank title = data not populated), show error state
  if (mode === 'edit' && formError && !formData.title && !formData.sku) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-6 max-w-lg mx-auto text-center px-4">
        <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-950/40 flex items-center justify-center">
          <AlertTriangle className="w-8 h-8 text-red-500" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Failed to Load Product</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{formError}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push(returnPath)}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            ← Back to Catalog
          </button>
          <button
            type="button"
            onClick={() => { setFormError(''); setProductLoadRetry(r => r + 1); }}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28 max-w-7xl xl:max-w-[1600px] mx-auto">
      {/* 1. TOP STICKY ENTERPRISE COMMAND BAR */}
      <div className="sticky top-0 z-30 backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Breadcrumbs & Title */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Link
              href={returnPath}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-cyan-400 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              title="Return to Catalog"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0 max-w-md xl:max-w-xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <Link href={returnPath} className="hover:underline">Hardware Catalog</Link>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-blue-600 dark:text-cyan-400 font-bold">
                  {portal === 'reseller'
                    ? (mode === 'edit' ? 'Vendor SKU Studio' : 'Submit Hardware SKU')
                    : (mode === 'edit' ? 'SKU Configuration Studio' : 'New Hardware SKU')}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight truncate mt-0.5" title={formData.title}>
                {formData.title || (mode === 'edit' ? 'Edit Hardware SKU' : (portal === 'reseller' ? 'Add New Hardware Product SKU' : 'Add New Hardware SKU'))}
              </h1>
            </div>
          </div>

          {/* Controls: Status & Actions */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end shrink-0">

            {/* Status Selector */}
            <div className="relative inline-flex items-center">
              <span className={`absolute left-3 w-2 h-2 rounded-full pointer-events-none transition-colors ${
                formData.status === 'ACTIVE'
                  ? 'bg-emerald-500 ring-2 ring-emerald-500/20'
                  : formData.status === 'DRAFT'
                  ? 'bg-amber-500 ring-2 ring-amber-500/20'
                  : 'bg-slate-400'
              }`} />
              <select
                value={formData.status}
                onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                className={`h-9 text-xs font-bold pl-7 pr-3 rounded-xl border cursor-pointer focus:outline-none transition-all whitespace-nowrap shrink-0 shadow-2xs ${
                  formData.status === 'ACTIVE'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                    : formData.status === 'DRAFT'
                    ? 'bg-amber-50/80 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                }`}
              >
                <option value="ACTIVE">Active (Live in Catalog)</option>
                <option value="DRAFT">Draft (Unpublished)</option>
                <option value="ARCHIVED">Archived (Hidden)</option>
              </select>
            </div>

            <Link
              href={returnPath}
              className="h-9 px-3.5 flex items-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Discard
            </Link>

            <button
              type="button"
              onClick={() => handleSaveProduct('DRAFT')}
              disabled={isSubmitting}
              className="h-9 px-3.5 flex items-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Save Draft
            </button>

            <button
              type="button"
              onClick={() => handleSaveProduct()}
              disabled={isSubmitting}
              className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm shadow-blue-600/25 flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 shrink-0 whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{mode === 'edit' ? 'Save Changes' : (portal === 'reseller' ? 'Submit SKU for Review' : 'Publish SKU')}</span>
                  <span className="hidden xl:inline text-[10px] opacity-70 font-mono">⌘S</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live SKU Summary Ribbon */}
        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto text-xs scrollbar-none">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">SKU</span>
            <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">{formData.sku || 'N/A'}</span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/40 shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500 dark:text-blue-400">Price</span>
            <span className="font-mono text-xs font-bold text-blue-700 dark:text-cyan-300">{formatPrice(formData.price)}</span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-900/40 shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Margin</span>
            <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {profitMetrics.margin}% (+{profitMetrics.profit} AED)
            </span>
          </div>

          {portal !== 'admin' && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Stock</span>
              <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">{formData.stock} units</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-900/40 shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400">VAT</span>
            <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">{formData.chargeTax ? '5% Standard' : 'Tax Exempt'}</span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Billable Weight</span>
            <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">{volumetricMetrics.billableWeight} kg</span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Specs</span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{configuredSpecsCount} defined</span>
          </div>

          {formData.hasVariants && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50/60 dark:bg-purple-950/40 border border-purple-200/60 dark:border-purple-900/40 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-500 dark:text-purple-400">Variants</span>
              <span className="text-xs font-bold text-purple-700 dark:text-purple-300">{formData.variants.length} active</span>
            </div>
          )}
        </div>
      </div>

      {/* Notifications */}
      {formError && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-3 animate-fadeIn">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="font-semibold">{formError}</span>
        </div>
      )}

      {successNotice && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-3 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="font-semibold">{successNotice}</span>
        </div>
      )}

      {imageActionNotice && (
        <div className={`p-4 rounded-2xl text-xs flex items-center gap-3 animate-fadeIn border ${
          imageActionNotice.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
            : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
        }`}>
          {imageActionNotice.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span className="font-semibold">{imageActionNotice.message}</span>
        </div>
      )}

      {/* 2. TABBED STEP-BY-STEP WORKSPACE NAVIGATION */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 shadow-sm flex items-center gap-1 overflow-x-auto scrollbar-none relative">
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer min-w-[140px] z-10 ${isActive
                  ? 'text-white font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              {isActive && (
                <motion.span
                  layoutId="activeProductEditorTab"
                  className="absolute inset-0 rounded-xl bg-blue-600 shadow-md shadow-blue-600/25 -z-10"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                />
              )}
              {Icon && <Icon className="w-4 h-4 shrink-0" />}
              <span>{idx + 1}. {tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* MASTER 2-COLUMN ENTERPRISE WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ===================== LEFT / MAIN COLUMN (8 COLS) ===================== */}
        <div className="lg:col-span-8 space-y-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="space-y-8"
            >
          {/* SECTION 1: GENERAL PRODUCT & MEDIA STUDIO */}
          {activeTab === 'general' && (
            <div id="section-overview" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <Package className="w-5 h-5 text-blue-600" />
                    <span>Product Identification & Visual Studio</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Define commercial model name, SKU barcode identifiers, and high-definition photography.
                  </p>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-cyan-400 border border-blue-200 dark:border-blue-800">
                  Step 1
                </span>
              </div>

              {/* Title */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Product Title / Commercial Model Name *
                    </label>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md transition-colors ${
                        formData.title.length >= 80
                          ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 font-bold border border-rose-200 dark:border-rose-900'
                          : formData.title.length >= 70
                          ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 font-bold border border-amber-200 dark:border-amber-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {formData.title.length} / 80 characters
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="e.g. HP ProBook 460 G11 Intel Core Ultra 5 16.1 FHD BL ENG DOS"
                    value={formData.title}
                    onChange={e => {
                      const val = e.target.value.slice(0, 80);
                      setFormData(prev => ({
                        ...prev,
                        title: val,
                        slug: prev.slug ? prev.slug : val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
                      }));
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-3 rounded-xl text-sm font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 shadow-inner"
                  />
                </div>

                {taxonomyError && <div role="alert" className="text-sm text-red-600">{taxonomyError} <button type="button" onClick={() => setTaxonomyRetry(n => n + 1)} className="underline">Retry</button></div>}
                {!taxonomyLoading && !taxonomyError && categories.length === 0 && <p className="text-sm text-amber-700">No hardware categories are configured. <Link href="/admin/categories" className="underline">Manage categories</Link></p>}
                {/* Category & Brand Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      Hardware Category
                    </label>
                    <select
                      aria-label="Hardware Category"
                      disabled={taxonomyLoading && categories.length === 0}
                      value={formData.categoryId}
                      onChange={e => {
                        const cat = categories.find(c => c.id === e.target.value);
                        setFormData(prev => ({
                          ...prev,
                          categoryId: e.target.value,
                          categoryName: cat?.name || prev.categoryName,
                          sku: mode === 'create' && prev.sku.startsWith('NX-') ? generateRandomSku(e.target.value) : prev.sku,
                        }));
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600 font-bold cursor-pointer"
                    >
                      <option value="">{taxonomyLoading && categories.length === 0 ? 'Loading categories…' : 'Select a hardware category'}</option>
                      {formData.categoryId && !categories.some(c => c.id === formData.categoryId) && (
                        <option value={formData.categoryId}>{formData.categoryName || formData.categoryId}</option>
                      )}
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      Brand / Manufacturer
                    </label>
                    <select
                      aria-label="Brand / Manufacturer"
                      value={formData.brandId}
                      onChange={e => {
                        const b = brands.find(brand => brand.id === e.target.value);
                        setFormData(prev => ({
                          ...prev,
                          brandId: e.target.value,
                          brandName: b?.name || prev.brandName,
                        }));
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600 font-bold cursor-pointer"
                    >
                      <option value="">Select a manufacturer</option>
                      {formData.brandId && !brands.some(b => b.id === formData.brandId) && (
                        <option value={formData.brandId}>{formData.brandName || formData.brandId}</option>
                      )}
                      {brands.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Descriptions */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Short Commercial Teaser
                  </label>
                  <input
                    type="text"
                    placeholder="Concise commercial summary for cards and search snippets"
                    value={formData.shortDescription}
                    onChange={e => setFormData({ ...formData, shortDescription: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Full Technical Overview & Architectural Highlights
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Comprehensive architectural features, enterprise workload suitability, thermal design..."
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-950 p-4 rounded-xl text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                {/* ── Multi-Asset Gallery Studio ── */}
                <div className="pt-6 border-t border-slate-100 dark:border-slate-800">

                  {/* Studio Container Card */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50/80 to-white dark:from-slate-900/60 dark:to-slate-900 overflow-hidden shadow-sm">

                    {/* Studio Top Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white shadow-sm shadow-blue-600/30">
                          <ImageIcon className="w-4.5 h-4.5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">Multi-Asset Gallery Studio</h3>
                            <span className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                              formData.images.length > 0
                                ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/60 dark:border-blue-800 dark:text-cyan-300'
                                : 'bg-slate-100 border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${formData.images.length > 0 ? 'bg-blue-500' : 'bg-slate-400'}`} />
                              {formData.images.length} asset{formData.images.length !== 1 ? 's' : ''}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                            Storefront hero photography &amp; supplementary multi-angle hardware visuals
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {formData.images.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setFormData(prev => ({ ...prev, images: [], primaryImage: '', thumbnail: '', image: '' }));
                              setFailedPreviewUrl(null);
                              void persistImageFields('', []);
                            }}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-transparent hover:border-rose-200 dark:hover:border-rose-900/50 transition-all cursor-pointer flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Clear All</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isUploading}
                          onClick={() => galleryFileInputRef.current?.click()}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-[11px] font-bold shadow-sm shadow-blue-600/25 flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                        >
                          {isUploading ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UploadCloud className="w-3.5 h-3.5" />
                          )}
                          <span>{isUploading && uploadProgress ? `Uploading ${uploadProgress.current}/${uploadProgress.total}` : 'Upload Files'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Hidden File Inputs */}
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                      onChange={e => {
                        if (e.target.files && e.target.files[0]) {
                          handleFileUpload(e.target.files[0], true);
                        }
                        e.target.value = '';
                      }}
                    />
                    <input
                      type="file"
                      ref={galleryFileInputRef}
                      className="hidden"
                      multiple
                      accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                      onChange={e => {
                        if (e.target.files && e.target.files[0]) {
                          handleFileUpload(Array.from(e.target.files), false);
                        }
                        e.target.value = '';
                      }}
                    />

                    {/* URL Import Bar */}
                    <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40">
                      <div className="flex gap-2 items-center">
                        <div className="relative flex-1 group">
                          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors pointer-events-none">
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                          </div>
                          <input
                            type="url"
                            placeholder="Paste image URL (PNG, WEBP, JPG) and press Enter or click Add…"
                            value={galleryUrlInput}
                            onChange={e => { setGalleryUrlInput(e.target.value); setImageUrlError(''); }}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddGalleryImage(galleryUrlInput, true);
                              }
                            }}
                            className="w-full bg-slate-50 dark:bg-slate-950 pl-9 pr-3.5 py-2 rounded-xl text-[11px] font-mono text-slate-700 dark:text-slate-300 placeholder:text-slate-400 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddGalleryImage(galleryUrlInput, true)}
                          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-[11px] font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 border border-slate-700 dark:border-slate-600"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add URL
                        </button>
                      </div>
                      {imageUrlError && (
                        <p role="alert" className="mt-2 text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
                          <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                          {imageUrlError}
                        </p>
                      )}
                      {isUploading && uploadProgress && (
                        <div className="mt-2 flex items-center gap-2 text-[11px] text-blue-600 dark:text-cyan-400 font-medium">
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          <span>Uploading {uploadProgress.current}/{uploadProgress.total}: {uploadProgress.fileName}</span>
                        </div>
                      )}
                    </div>

                    {/* Two-Column Canvas */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 dark:divide-slate-800">

                      {/* Left: Primary Cover (5 cols) */}
                      <div className="lg:col-span-5 p-5 space-y-3">
                        {/* Column Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center">
                              <Star className="w-3 h-3 text-blue-600 dark:text-cyan-400" />
                            </span>
                            <div>
                              <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 tracking-wide">Primary Cover</p>
                              <p className="text-[9.5px] text-slate-400 font-medium tracking-wider uppercase">Storefront Hero Image</p>
                            </div>
                          </div>
                          {formData.primaryImage && (
                            <button
                              type="button"
                              onClick={() => {
                                const remaining = formData.images.filter(img => img !== formData.primaryImage && !isPlaceholderImageUrl(img));
                                const nextPrimary = remaining[0] || '';
                                setFormData(prev => ({
                                  ...prev,
                                  primaryImage: nextPrimary,
                                  thumbnail: nextPrimary,
                                  image: nextPrimary,
                                  images: remaining,
                                }));
                                setFailedPreviewUrl(null);
                                void persistImageFields(nextPrimary, remaining);
                              }}
                              className="text-[10px] text-rose-500 hover:text-rose-700 font-bold px-2 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer border border-transparent hover:border-rose-200 dark:hover:border-rose-900/50"
                            >
                              ✕ Remove
                            </button>
                          )}
                        </div>

                        {/* Cover Dropzone */}
                        <div
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={e => handleDrop(e, true)}
                          className={`relative rounded-2xl overflow-hidden border-2 transition-all group ${
                            isDragging
                              ? 'border-blue-500 ring-4 ring-blue-500/15 bg-blue-50/40 dark:bg-blue-950/30'
                              : formData.primaryImage && !isPlaceholderImageUrl(formData.primaryImage) && productImageUrl(formData.primaryImage) && failedPreviewUrl !== getSafeImageUrl(formData.primaryImage)
                              ? 'border-blue-400/60 dark:border-blue-700/60 bg-white dark:bg-slate-950 shadow-sm'
                              : 'border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/20'
                          }`}
                          style={{ aspectRatio: '4/3' }}
                        >
                          {formData.primaryImage && !isPlaceholderImageUrl(formData.primaryImage) && productImageUrl(formData.primaryImage) && failedPreviewUrl !== getSafeImageUrl(formData.primaryImage) ? (
                            <>
                              <img
                                src={getSafeImageUrl(formData.primaryImage)}
                                alt="Primary Cover"
                                className="w-full h-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
                                key={getSafeImageUrl(formData.primaryImage)}
                                onError={e => setFailedPreviewUrl(e.currentTarget.getAttribute('src'))}
                              />
                              {/* Cover Badge */}
                              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-blue-600/90 backdrop-blur-md text-[10px] font-bold text-white flex items-center gap-1 shadow-md">
                                <Star className="w-2.5 h-2.5 fill-white text-white" />
                                Storefront Cover
                              </div>
                              {/* Hover Replace Overlay */}
                              <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-all duration-200 flex flex-col items-center justify-center gap-2 backdrop-blur-[2px]">
                                <button
                                  type="button"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all hover:scale-105 active:scale-100"
                                >
                                  <UploadCloud className="w-4 h-4" />
                                  Replace Cover
                                </button>
                                <span className="text-[10px] text-slate-300 font-normal">Drop a new file to replace</span>
                              </div>
                            </>
                          ) : (
                            <div
                              onClick={() => fileInputRef.current?.click()}
                              className="w-full h-full flex flex-col items-center justify-center gap-3 cursor-pointer p-6 text-center"
                            >
                              <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center text-blue-500 dark:text-cyan-400 group-hover:scale-110 transition-transform">
                                {isUploading ? (
                                  <RefreshCw className="w-6 h-6 animate-spin" />
                                ) : (
                                  <UploadCloud className="w-6 h-6" />
                                )}
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                  {isUploading ? 'Uploading…' : formData.primaryImage ? 'Preview unavailable' : 'Drop or Select Cover'}
                                </p>
                                <p className="text-[10.5px] text-slate-400 mt-0.5">PNG · WEBP · JPG accepted</p>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* URL Path Field */}
                        <div className="space-y-1">
                          <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                            Cover URL / Path
                          </label>
                          <input
                            type="text"
                            placeholder="/images/products/… or https://…"
                            value={formData.primaryImage}
                            onChange={e => {
                              const val = e.target.value.trim();
                              setFormData(prev => {
                                const cleanExisting = prev.images.filter(img => img !== val && !isPlaceholderImageUrl(img));
                                return {
                                  ...prev,
                                  primaryImage: val,
                                  thumbnail: val,
                                  image: val,
                                  images: val ? [val, ...cleanExisting] : cleanExisting,
                                };
                              });
                              setFailedPreviewUrl(null);
                            }}
                            onBlur={() => {
                              const primary = formData.primaryImage || '';
                              void persistImageFields(primary, formData.images);
                            }}
                            className="w-full bg-white dark:bg-slate-950 px-3 py-1.5 rounded-xl text-[11px] font-mono text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all"
                          />
                        </div>
                      </div>

                      {/* Right: Gallery Queue (7 cols) */}
                      <div className="lg:col-span-7 p-5 space-y-3">
                        {/* Column Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                              <ImageIcon className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                            </span>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 tracking-wide">Gallery Queue</p>
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                  {formData.images.length} in carousel
                                </span>
                              </div>
                              <p className="text-[9.5px] text-slate-400 font-medium tracking-wider uppercase">Secondary Angles &amp; Supplementary</p>
                            </div>
                          </div>
                          <span className="text-[9.5px] text-slate-400 hidden sm:flex items-center gap-1">
                            <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />
                            Set cover · arrows to reorder
                          </span>
                        </div>

                        {/* Gallery Grid or Empty State */}
                        {formData.images.length > 0 ? (
                          <div
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={e => handleDrop(e, false)}
                            className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto rounded-xl"
                          >
                            {formData.images.map((imgUrl, imgIdx) => {
                              const isPrimary = imgUrl === formData.primaryImage;
                              return (
                                <div
                                  key={imgIdx}
                                  className={`group/card relative rounded-xl overflow-hidden border-2 transition-all bg-white dark:bg-slate-900 shadow-xs ${
                                    isPrimary
                                      ? 'border-blue-500 ring-2 ring-blue-500/20'
                                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm'
                                  }`}
                                >
                                  <div className="aspect-[4/3] flex items-center justify-center p-2 relative bg-slate-50 dark:bg-slate-950">
                                    <img
                                      src={getSafeImageUrl(imgUrl)}
                                      alt={`Asset ${imgIdx + 1}`}
                                      className="w-full h-full object-contain"
                                    />
                                    {isPrimary && (
                                      <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-blue-600 text-[9px] font-bold text-white flex items-center gap-0.5 shadow-xs">
                                        <Star className="w-2 h-2 fill-white" />
                                        Cover
                                      </div>
                                    )}
                                    {/* Quick Action Overlay */}
                                    <div className="absolute inset-0 bg-slate-950/50 opacity-0 group-hover/card:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleSetPrimaryImage(imgIdx)}
                                        disabled={isPrimary}
                                        className={`p-1.5 rounded-lg transition-colors ${
                                          isPrimary
                                            ? 'bg-amber-500 text-white cursor-default'
                                            : 'bg-white/90 hover:bg-amber-500 text-slate-700 hover:text-white cursor-pointer'
                                        }`}
                                        title={isPrimary ? 'Already Cover' : 'Set as Cover'}
                                      >
                                        <Star className={`w-3 h-3 ${isPrimary ? 'fill-white' : ''}`} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveGalleryImage(imgIdx)}
                                        className="p-1.5 rounded-lg bg-white/90 hover:bg-rose-500 text-slate-700 hover:text-white cursor-pointer transition-colors"
                                        title="Remove"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Reorder Footer */}
                                  <div className="px-1.5 py-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white/80 dark:bg-slate-900/80">
                                    <div className="flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        disabled={imgIdx === 0}
                                        onClick={() => handleMoveImage(imgIdx, 'left')}
                                        className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-25 cursor-pointer transition-colors"
                                        title="Move earlier"
                                      >
                                        <MoveLeft className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={imgIdx === formData.images.length - 1}
                                        onClick={() => handleMoveImage(imgIdx, 'right')}
                                        className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-25 cursor-pointer transition-colors"
                                        title="Move later"
                                      >
                                        <MoveRight className="w-3 h-3" />
                                      </button>
                                    </div>
                                    <span className="text-[9px] font-mono text-slate-400">{imgIdx + 1}/{formData.images.length}</span>
                                  </div>
                                </div>
                              );
                            })}

                            {/* Add More Tile */}
                            <div
                              onClick={() => galleryFileInputRef.current?.click()}
                              className="aspect-[4/3] rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600 hover:bg-blue-50/30 dark:hover:bg-blue-950/20 flex flex-col items-center justify-center p-3 text-center cursor-pointer transition-all group"
                            >
                              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-100 dark:group-hover:bg-blue-950/80 text-slate-400 group-hover:text-blue-600 flex items-center justify-center mb-1.5 transition-all group-hover:scale-110">
                                <Plus className="w-4 h-4" />
                              </div>
                              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 group-hover:text-blue-600 transition-colors">Add More</span>
                            </div>
                          </div>
                        ) : (
                          /* Empty Gallery State */
                          <div
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={e => handleDrop(e, false)}
                            onClick={() => galleryFileInputRef.current?.click()}
                            className={`rounded-xl border-2 border-dashed transition-all cursor-pointer group flex flex-col items-center justify-center p-8 text-center ${
                              isDragging
                                ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                                : 'border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 bg-slate-50/40 dark:bg-slate-950/30 hover:bg-blue-50/20'
                            }`}
                            style={{ minHeight: '280px' }}
                          >
                            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center text-slate-400 group-hover:text-blue-500 group-hover:border-blue-200 dark:group-hover:border-blue-700 transition-all group-hover:scale-105 mb-3">
                              <ImageIcon className="w-6 h-6" />
                            </div>
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Gallery queue is empty</p>
                            <p className="text-[11px] text-slate-400 max-w-[220px] mt-1.5 leading-relaxed">
                              Upload supplementary angles, rear I/O shots, and packaging photos here
                            </p>
                            <div className="mt-4 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1.5 group-hover:bg-blue-500 transition-colors shadow-sm shadow-blue-600/20">
                              <UploadCloud className="w-3.5 h-3.5" />
                              Browse Files
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 1 Footer Navigation */}
                <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveTab('pricing')}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm shadow-blue-600/20 cursor-pointer"
                  >
                    <span>Next: Pricing & Financials</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: PRICING, FINANCIALS & UAE VAT */}
          {activeTab === 'pricing' && (
            <div id="section-pricing" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-blue-600" />
                    <span>Commercial Pricing, Profitability & UAE VAT</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Unit economics, margin analytics, compare-at MSRP, and UAE Federal Tax Authority VAT exemption.
                  </p>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-cyan-400 border border-blue-200 dark:border-blue-800">
                  Step 2
                </span>
              </div>

              {/* Pricing 3-Input Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Commercial Selling Price (AED) *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.price}
                      onChange={e => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-3 rounded-xl text-base font-mono font-black text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">AED</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Compare-At / MSRP (AED)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.originalPrice}
                      onChange={e => setFormData({ ...formData, originalPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-3 rounded-xl text-base font-mono font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">AED</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Cost of Goods / COGS (AED)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.costPrice}
                      onChange={e => setFormData({ ...formData, costPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-3 rounded-xl text-base font-mono font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">AED</span>
                  </div>
                </div>
              </div>

              {/* Warehouse Available Stock Units (Admin Direct Inventory) */}
              {portal === 'admin' && (
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                        <Warehouse className="w-4 h-4 text-blue-600" />
                        <span>Direct Warehouse Stock & Inventory Thresholds</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">Physical units available in central Dubai logistics hub</div>
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                      {formData.stock} units on hand
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                        Available Stock Quantity (Units) *
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={formData.stock}
                          onChange={e => setFormData(p => ({ ...p, stock: Math.max(0, parseInt(e.target.value, 10) || 0) }))}
                          className="w-full bg-white dark:bg-slate-900 px-4 py-3 rounded-xl text-base font-mono font-black text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600"
                          placeholder="e.g. 25"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">units</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">Available physical units in stock for customer order fulfillment.</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                        Low Stock Alert Threshold
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={formData.lowStockThreshold}
                          onChange={e => setFormData(p => ({ ...p, lowStockThreshold: Math.max(1, parseInt(e.target.value, 10) || 5) }))}
                          className="w-full bg-white dark:bg-slate-900 px-4 py-3 rounded-xl text-base font-mono font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600"
                          placeholder="e.g. 5"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">units</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">System alerts your team when remaining stock falls below this quantity.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* ── B2B Volume Tiered Pricing Matrix ── */}
              {formData.tieredPricing && formData.tieredPricing.length > 0 && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                  <div className="p-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                        <Percent className="w-3.5 h-3.5 text-blue-600" /> B2B Volume Tiered Pricing Matrix
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">Wholesale discount tiers for enterprise bulk orders</div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-cyan-300">
                      {formData.tieredPricing.length} Tiers
                    </span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400">
                      <tr>
                        <th className="py-3 px-4">Min. Qty</th>
                        <th className="py-3 px-4">Discount</th>
                        <th className="py-3 px-4 text-right">Unit Price (AED)</th>
                        <th className="py-3 px-4 text-right">Savings/Unit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {formData.tieredPricing.map((tier, tIdx) => {
                        const savings = formData.price - tier.unitPrice;
                        return (
                          <tr key={tIdx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                            <td className="py-3 px-4">
                              <input
                                type="number"
                                min="1"
                                value={tier.minQty}
                                onChange={e => {
                                  const tiers = [...(formData.tieredPricing || [])];
                                  tiers[tIdx] = { ...tiers[tIdx], minQty: parseInt(e.target.value, 10) || 1 };
                                  setFormData(prev => ({ ...prev, tieredPricing: tiers }));
                                }}
                                className="w-20 bg-slate-50 dark:bg-slate-950 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold"
                              />
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min="0"
                                  max="80"
                                  value={tier.discountPercent}
                                  onChange={e => handleUpdateTierPrice(tIdx, parseFloat(e.target.value) || 0)}
                                  className="w-20 bg-slate-50 dark:bg-slate-950 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400"
                                />
                                <span className="text-slate-400 text-[10px]">%</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-black text-slate-900 dark:text-white">
                              {tier.unitPrice.toLocaleString()} AED
                            </td>
                            <td className="py-3 px-4 text-right">
                              {savings > 0 ? (
                                <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">-{savings.toLocaleString()} AED</span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* UAE VAT 5% Compliance Box */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>UAE Federal Tax Authority (FTA) 5% VAT</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${formData.chargeTax ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-slate-200 text-slate-600'
                      }`}>
                      {formData.chargeTax ? 'Standard 5% Rate' : 'Zero-Rated / Tax Exempt'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {formData.chargeTax
                      ? `Taxable: Net Price ${(formData.price / 1.05).toFixed(2)} AED + 5% VAT ${(formData.price - (formData.price / 1.05)).toFixed(2)} AED`
                      : 'Applicable for Designated Free Zones (JAFZA, DAFZA) or direct international export sales.'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, chargeTax: !prev.chargeTax }))}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${formData.chargeTax ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${formData.chargeTax ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>

              {/* Section 2 Footer Navigation */}
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('general')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back: Overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab(portal === 'admin' ? 'specs' : 'inventory')}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm shadow-blue-600/20 cursor-pointer"
                >
                  <span>{portal === 'admin' ? 'Next: Technical Specs' : 'Next: Warehousing & Stock'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* SECTION 3: WAREHOUSING & REGIONAL HUBS (Reseller Only) */}
          {portal !== 'admin' && activeTab === 'inventory' && (
            <div id="section-warehousing" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <Warehouse className="w-5 h-5 text-blue-600" />
                    <span>Regional Warehouse Nodes & Stock Allocations</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Atomic stock distribution across Dubai JAFZA, Deira, Abu Dhabi, and Sharjah depots.
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.inventoryTracked}
                      onChange={e => setFormData({ ...formData, inventoryTracked: e.target.checked })}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Track Quantities</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.allowBackorder}
                      onChange={e => setFormData({ ...formData, allowBackorder: e.target.checked })}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Allow Backorders</span>
                  </label>
                </div>
              </div>

              {/* Smart Distribution Preset Buttons */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center gap-2 mb-1">
                  <Warehouse className="w-3.5 h-3.5 text-blue-600" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Smart Stock Distribution</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleSmartStockDistribution('consolidate_jafza')}
                    className="text-xs px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer transition-all flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Consolidate JAFZA
                  </button>
                  <button type="button" onClick={() => handleSmartStockDistribution('even')}
                    className="text-xs px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer transition-all">
                    Distribute Evenly
                  </button>
                  <button type="button" onClick={() => handleSmartStockDistribution('ratio_70_10')}
                    className="text-xs px-3 py-1.5 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold hover:bg-indigo-200 dark:hover:bg-indigo-900 cursor-pointer transition-all">
                    Enterprise 70/10/10/10
                  </button>
                  <button type="button" onClick={() => handleSmartStockDistribution('clear')}
                    className="text-xs px-3 py-1.5 rounded-xl bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 font-bold hover:bg-red-200 dark:hover:bg-red-900 cursor-pointer transition-all">
                    <X className="w-3 h-3 inline mr-0.5" /> Clear All
                  </button>
                </div>
              </div>

              {/* Warehouse Stock Matrix Table with Bin Tracking */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400">
                    <tr>
                      <th className="py-3 px-4">Warehouse Facility</th>
                      <th className="py-3 px-3">Bin / Aisle / Rack</th>
                      <th className="py-3 px-3 text-center">Safety Stock</th>
                      <th className="py-3 px-3 text-center">Available</th>
                      <th className="py-3 px-3 text-center">Committed</th>
                      <th className="py-3 px-3 text-center">Unavailable</th>
                      <th className="py-3 px-3 text-right">On Hand</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {formData.locations.map((loc, idx) => (
                      <tr key={loc.locationId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white min-w-[140px]">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${loc.available > 0 ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            <span className="text-[11px]">{loc.locationName}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 pl-4">{loc.city}</div>
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="text"
                            placeholder="e.g. A-04-18"
                            value={loc.binLocation || ''}
                            onChange={e => handleLocationBinChange(idx, e.target.value)}
                            className="w-24 bg-slate-50 dark:bg-slate-950 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-[10px] font-mono"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            min="0"
                            value={loc.safetyStock ?? 0}
                            onChange={e => handleLocationSafetyStockChange(idx, parseInt(e.target.value, 10) || 0)}
                            className="w-16 mx-auto block bg-slate-50 dark:bg-slate-950 text-center py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono text-amber-600 dark:text-amber-400"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            min="0"
                            value={loc.available}
                            onChange={e => handleLocationStockChange(idx, 'available', parseInt(e.target.value, 10) || 0)}
                            className="w-20 mx-auto block bg-slate-50 dark:bg-slate-950 text-center py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-blue-600 dark:text-cyan-400"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            min="0"
                            value={loc.committed}
                            onChange={e => handleLocationStockChange(idx, 'committed', parseInt(e.target.value, 10) || 0)}
                            className="w-20 mx-auto block bg-slate-50 dark:bg-slate-950 text-center py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            min="0"
                            value={loc.unavailable}
                            onChange={e => handleLocationStockChange(idx, 'unavailable', parseInt(e.target.value, 10) || 0)}
                            className="w-20 mx-auto block bg-slate-50 dark:bg-slate-950 text-center py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono"
                          />
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-slate-900 dark:text-white">
                          {loc.onHand}
                          {(loc.safetyStock ?? 0) > 0 && loc.available <= (loc.safetyStock ?? 0) && (
                            <div className="text-[9px] text-amber-600 dark:text-amber-400 font-bold">Low</div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Low Stock Alert Level */}
              <div className="flex items-center justify-end gap-2">
                <span className="text-xs text-slate-500 font-semibold">Global Low-Stock Alert:</span>
                <input
                  type="number"
                  min="1"
                  value={formData.lowStockThreshold}
                  onChange={e => setFormData({ ...formData, lowStockThreshold: parseInt(e.target.value, 10) || 5 })}
                  className="w-16 bg-slate-50 dark:bg-slate-950 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-center"
                />
                <span className="text-xs text-slate-400">units</span>
              </div>

              {/* Section 3 Footer Navigation */}
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('pricing')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back: Pricing</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('specs')}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm shadow-blue-600/20 cursor-pointer"
                >
                  <span>Next: Technical Specs</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* SECTION 4: TECHNICAL SPECIFICATIONS MATRIX */}
          {activeTab === 'specs' && (
            <div id="section-specs" className="space-y-6">

              {/* 1. SMART CATEGORY KEY HIGHLIGHTS (ESSENTIAL SPECS) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
                <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 text-xl shadow-xs select-none">
                      {formData.categoryId === 'cat_laptops' ? '💻' :
                       formData.categoryId === 'cat_gpus' ? '⚡' :
                       formData.categoryId === 'cat_processors' ? '🧠' :
                       formData.categoryId === 'cat_storage' ? '💾' :
                       formData.categoryId === 'cat_ram' ? '⚡' :
                       formData.categoryId === 'cat_monitors' ? '🖥️' : '📋'}
                    </div>
                    <div>
                      <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <span>Category Key Highlights</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-cyan-300">
                          {formData.categoryName || 'Essential Hardware'}
                        </span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Essential specifications buyers look for when shopping for {formData.categoryName || 'hardware'}. Quick and intuitive for non-technical users.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-blue-600 dark:text-cyan-400 bg-blue-50 dark:bg-blue-950/60 px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800">
                    {configuredSpecsCount} specs configured
                  </span>
                </div>

                {/* Grid of Essential Specs for this Category */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {(SIMPLE_CATEGORY_SPECS[formData.categoryId] || SIMPLE_CATEGORY_SPECS.cat_laptops).map((field) => {
                    const currentVal = formData.specifications[field.key] || '';
                    return (
                      <div key={field.key} className="space-y-2 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            {field.label}
                          </label>
                          {currentVal && (
                            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                              <Check className="w-3 h-3" /> Set
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          placeholder={field.placeholder}
                          value={currentVal}
                          onChange={e => handleSpecChange(field.key, e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                        />
                        {/* Quick Presets & Dropdown for this field */}
                        {field.options && field.options.length > 0 && (
                          <div className="space-y-1.5 pt-0.5">
                            <select
                              value={field.options.includes(currentVal) ? currentVal : (currentVal ? '__CUSTOM__' : '')}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val && val !== '__CUSTOM__') {
                                  handleSpecChange(field.key, val);
                                }
                              }}
                              className="w-full bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-blue-600 transition-all cursor-pointer"
                            >
                              <option value="">-- Or choose from {field.label} presets --</option>
                              {currentVal && !field.options.includes(currentVal) && (
                                <option value="__CUSTOM__">Manual Custom: {currentVal}</option>
                              )}
                              {field.options.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                            <div className="flex flex-wrap gap-1.5">
                              {field.options.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => handleSpecChange(field.key, opt)}
                                  className={`text-[10px] px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                                    currentVal === opt
                                      ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-xs'
                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-700'
                                  }`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. COMPLETE ENGINEERING SPECIFICATION MATRIX (ALL 60+ FIELDS) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm">

              {/* Section Header */}
              <div className="px-6 sm:px-8 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-4 bg-slate-50 dark:bg-slate-900/60 rounded-t-3xl">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">Technical Specifications &amp; Hardware Matrix</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Configure hardware parameters across engineering groups and custom definitions.</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900 dark:text-white">{configuredSpecsCount} <span className="font-normal text-slate-400">/ {SPECIFICATION_GROUPS.reduce((t, g) => t + g.fields.length, 0)}</span></div>
                    <div className="text-[10px] text-slate-400">params filled</div>
                  </div>
                  <div className="w-14 h-14 relative">
                    <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                      <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" className="text-slate-100 dark:text-slate-800" />
                      <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="3" stroke="#9333ea"
                        strokeDasharray={`${Math.round((configuredSpecsCount / Math.max(1, SPECIFICATION_GROUPS.reduce((t, g) => t + g.fields.length, 0))) * 100)} 100`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-blue-600 dark:text-cyan-400">
                      {Math.round((configuredSpecsCount / Math.max(1, SPECIFICATION_GROUPS.reduce((t, g) => t + g.fields.length, 0))) * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Body: Left Nav + Right Panel */}
              <div className="flex min-h-[520px]">

                {/* Left: Vertical Group Navigator */}
                <div className="w-56 sm:w-60 shrink-0 border-r border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3 space-y-1.5">
                  {SPECIFICATION_GROUPS.map((group, gIdx) => {
                    const isActive = activeSpecTab === group.id;
                    const filledCount = group.fields.filter(f => Boolean(formData.specifications[f.key])).length;
                    const totalCount = group.fields.length;
                    const fillPct = Math.round((filledCount / totalCount) * 100);
                    const pillColors = ['bg-blue-600', 'bg-blue-600', 'bg-emerald-600', 'bg-amber-500', 'bg-rose-600', 'bg-indigo-600'];
                    const textColors = ['text-blue-600', 'text-blue-600', 'text-emerald-600', 'text-amber-600', 'text-rose-600', 'text-indigo-600'];
                    const pc = pillColors[gIdx % pillColors.length];
                    const tc = textColors[gIdx % textColors.length];
                    return (
                      <button
                        key={group.id}
                        type="button"
                        onClick={() => setActiveSpecTab(group.id)}
                        className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer group ${isActive ? 'bg-white dark:bg-slate-900 shadow-sm border border-slate-200 dark:border-slate-700' : 'hover:bg-white/60 dark:hover:bg-slate-900/60'
                          }`}
                      >
                        <div className="flex items-start justify-between gap-1 mb-2">
                          <span className={`text-xs font-bold leading-snug ${isActive ? tc : 'text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'
                            }`}>{group.name}</span>
                          {filledCount > 0 && (
                            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full text-white ${pc} shrink-0 mt-0.5`}>{filledCount}</span>
                          )}
                        </div>
                        <div className="h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${pc}`} style={{ width: `${fillPct}%` }} />
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1 font-medium">{filledCount}/{totalCount} params filled</div>
                      </button>
                    );
                  })}

                  {(() => {
                    const isActive = activeSpecTab === 'custom';
                    const filledCount = formData.customSpecs.filter((cs) => cs.key.trim() && cs.value.trim()).length;
                    const totalCount = Math.max(formData.customSpecs.length, 1);
                    const fillPct = Math.round((filledCount / totalCount) * 100);
                    return (
                      <button
                        type="button"
                        onClick={() => setActiveSpecTab('custom')}
                        className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer group ${isActive ? 'bg-white dark:bg-slate-900 shadow-sm border border-violet-200 dark:border-violet-700/70' : 'hover:bg-white/60 dark:hover:bg-slate-900/60 border border-transparent'}`}
                      >
                        <div className="flex items-start justify-between gap-1 mb-2">
                          <span className={`text-xs font-bold leading-snug ${isActive ? 'text-violet-600 dark:text-violet-300' : 'text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'}`}>
                            Custom Definitions
                          </span>
                          {filledCount > 0 && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full text-white bg-violet-600 shrink-0 mt-0.5">{filledCount}</span>
                          )}
                        </div>
                        <div className="h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500 bg-violet-600" style={{ width: `${fillPct}%` }} />
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1 font-medium">
                          {formData.customSpecs.length > 0 ? `${filledCount}/${formData.customSpecs.length} definitions filled` : 'Add custom definitions'}
                        </div>
                      </button>
                    );
                  })()}
                </div>

                {/* Right: Spec Field Panel */}
                <div className="flex-1 p-6 sm:p-8 space-y-6 min-w-0">
                  {(() => {
                    if (activeSpecTab === 'custom') {
                      const filledCustom = formData.customSpecs.filter((cs) => cs.key.trim() && cs.value.trim()).length;
                      return (
                        <div className="space-y-6">
                          <div className="relative overflow-hidden rounded-2xl border border-violet-200/80 dark:border-violet-800/60 bg-gradient-to-br from-violet-50 via-white to-blue-50 dark:from-violet-950/30 dark:via-slate-900 dark:to-blue-950/20 p-5 sm:p-6 shadow-sm">
                            <div className="absolute -top-16 -right-16 h-40 w-40 rounded-full bg-violet-400/10 blur-3xl" />
                            <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white shadow-md shadow-violet-600/20">
                                    <Plus className="w-4 h-4" />
                                  </span>
                                  <div>
                                    <h3 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white">Custom Definitions</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Add further information and product-specific details beyond the standard specification groups.</p>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <div className="text-right">
                                  <div className="text-lg font-black text-slate-900 dark:text-white leading-none">{filledCustom}<span className="text-xs font-normal text-slate-400 dark:text-slate-500">/{formData.customSpecs.length}</span></div>
                                  <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">completed</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={handleAddCustomSpec}
                                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-sm shadow-violet-600/20 transition-all cursor-pointer"
                                >
                                  <Plus className="w-4 h-4" />
                                  Add Definition
                                </button>
                              </div>
                            </div>
                          </div>

                          {formData.customSpecs.length > 0 ? (
                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                              <AnimatePresence initial={false}>
                                {formData.customSpecs.map((cs, i) => {
                                  const isFilled = Boolean(cs.key.trim() && cs.value.trim());
                                  return (
                                    <motion.div
                                      key={i}
                                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                                      transition={{ duration: 0.18, ease: 'easeOut' }}
                                      className={`relative group rounded-2xl border p-4 space-y-3 transition-all ${isFilled ? 'border-violet-200 dark:border-violet-800/70 bg-white dark:bg-slate-900 shadow-sm' : 'border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40'}`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-violet-100 dark:bg-violet-950/60 text-[10px] font-black text-violet-700 dark:text-violet-300 shrink-0">{i + 1}</span>
                                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{cs.key.trim() || 'New Definition'}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          {isFilled && (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80 flex items-center gap-1">
                                              <Check className="w-2.5 h-2.5" /> Set
                                            </span>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveCustomSpec(i)}
                                            className="p-1 text-slate-400 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                                            title="Remove definition"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                      <div className="space-y-1.5">
                                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Definition Name</label>
                                        <input
                                          type="text"
                                          placeholder="e.g. TPM Security Chip, Cooling System, Certifications"
                                          value={cs.key}
                                          onChange={(e) => handleCustomSpecChange(i, 'key', e.target.value)}
                                          className="w-full bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-all placeholder:text-slate-400"
                                        />
                                      </div>
                                      <div className="space-y-1.5">
                                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Definition Value</label>
                                        <input
                                          type="text"
                                          placeholder="Enter the detail or value for this definition"
                                          value={cs.value}
                                          onChange={(e) => handleCustomSpecChange(i, 'value', e.target.value)}
                                          className="w-full bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-all placeholder:text-slate-400"
                                        />
                                      </div>
                                    </motion.div>
                                  );
                                })}
                              </AnimatePresence>
                            </div>
                          ) : (
                            <div className="rounded-2xl border-2 border-dashed border-violet-200 dark:border-violet-800/60 bg-violet-50/30 dark:bg-violet-950/10 p-10 text-center space-y-3">
                              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300">
                                <Plus className="w-6 h-6" />
                              </div>
                              <div>
                                <div className="text-sm font-bold text-slate-800 dark:text-slate-200">No custom definitions yet</div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">Add extra product information such as certifications, included accessories, compliance notes, or any specification not covered by the standard groups.</p>
                              </div>
                              <button
                                type="button"
                                onClick={handleAddCustomSpec}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-sm shadow-violet-600/20 transition-all cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                                Add Definition
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    }

                    const groupIndex = Math.max(0, SPECIFICATION_GROUPS.findIndex(g => g.id === activeSpecTab));
                    const currentGroup = SPECIFICATION_GROUPS[groupIndex] || SPECIFICATION_GROUPS[0];
                    const filledInGroup = currentGroup.fields.filter(f => Boolean(formData.specifications[f.key])).length;
                    return (
                      <div className="space-y-6">

                        {/* Group Header Banner — Theme Adaptive (Light & Dark) */}
                        <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm border border-slate-200 dark:border-slate-800">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0"></span>
                              <h3 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white">{currentGroup.name}</h3>
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-cyan-300 border border-blue-200 dark:border-blue-800/80 shadow-xs">
                                Group {groupIndex + 1} of {SPECIFICATION_GROUPS.length}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{currentGroup.description}</p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right">
                              <div className="text-lg font-black text-slate-900 dark:text-white leading-none">
                                {filledInGroup}<span className="text-xs font-normal text-slate-400 dark:text-slate-500">/{currentGroup.fields.length}</span>
                              </div>
                              <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">completed</div>
                            </div>
                            {filledInGroup > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const cleared = { ...formData.specifications };
                                  currentGroup.fields.forEach(f => { cleared[f.key] = ''; });
                                  setFormData(prev => ({ ...prev, specifications: cleared }));
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 hover:border-rose-200 dark:bg-white/10 dark:hover:bg-rose-500/20 dark:text-slate-200 dark:hover:text-rose-300 dark:border-white/15 text-xs font-bold cursor-pointer transition-all whitespace-nowrap shadow-xs"
                              >
                                Clear Group
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Spec Fields Grid — Clean 2-Column Professional Layout */}
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                          {currentGroup.fields.map(field => {
                            const presets = field.presetKey ? (SPECIFICATION_PRESETS[field.presetKey] || []) : (SPECIFICATION_PRESETS[field.key as keyof typeof SPECIFICATION_PRESETS] || []);
                            const currentValue = formData.specifications[field.key] || '';
                            const isFilled = Boolean(currentValue);
                            return (
                              <div key={field.key} className={`relative group rounded-2xl border transition-all p-4 space-y-2.5 ${isFilled ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm' : 'border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40'
                                }`}>
                                <div className="flex items-center justify-between gap-2">
                                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-snug">
                                    {field.label}
                                  </label>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {isFilled && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80 flex items-center gap-1">
                                        <Check className="w-2.5 h-2.5" /> Set
                                      </span>
                                    )}
                                    {isFilled && (
                                      <button
                                        type="button"
                                        onClick={() => handleSpecChange(field.key, '')}
                                        className="p-1 text-slate-400 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                                        title="Clear spec"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <SpecDualField
                                  label={field.label}
                                  fieldKey={field.key}
                                  value={currentValue}
                                  onChange={(next) => handleSpecChange(field.key, next)}
                                  options={presets}
                                  placeholder={field.placeholder || `Enter custom ${field.label}…`}
                                  ariaLabel={field.label}
                                />
                              </div>
                            );
                          })}
                        </div>

                        {/* Active params summary strip */}
                        {filledInGroup > 0 && (
                          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 space-y-2">
                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Active Parameters — {currentGroup.name}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {currentGroup.fields.filter(f => Boolean(formData.specifications[f.key])).map(f => (
                                <span
                                  key={f.key}
                                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-cyan-200 border border-blue-200/80 dark:border-blue-800 shadow-sm"
                                >
                                  <span className="text-slate-500 dark:text-slate-400">{f.label}:</span>
                                  <span className="font-bold text-slate-900 dark:text-white">{formData.specifications[f.key]}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleSpecChange(f.key, '')}
                                    className="p-0.5 text-cyan-400 hover:text-red-500 cursor-pointer transition-colors"
                                    title="Remove"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Section 4 Footer Navigation */}
              <div className="p-4 sm:p-6 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between rounded-b-3xl">
                <button
                  type="button"
                  onClick={() => setActiveTab(portal === 'admin' ? 'pricing' : 'inventory')}
                  className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{portal === 'admin' ? 'Back: Pricing & Financials' : 'Back: Warehousing'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('variants')}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm shadow-blue-600/20 cursor-pointer"
                >
                  <span>Next: Multi-SKU Variants</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
          )}

          {/* SECTION 5: VARIANTS & MULTI-SKU COMBINATIONS */}
          {activeTab === 'variants' && (
            <div id="section-variants" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-blue-600" />
                    <span>Product Variants & Multi-SKU Engine</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Generate multi-option matrices (RAM, Storage, Colors) with autonomous hierarchical SKUs and barcodes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData(p => ({ ...p, hasVariants: !p.hasVariants }))}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${formData.hasVariants
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    }`}
                >
                  {formData.hasVariants ? 'Multi-SKU Matrix Enabled' : 'Enable Multi-SKU Mode'}
                </button>
              </div>

              {formData.hasVariants ? (
                <div className="space-y-6">
                  {/* Option Builder */}
                  <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-5">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <div className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                          1. Define Variant Options
                        </div>
                        <div className="text-xs text-slate-500">Configure parameters like Memory or Storage Capacity with values</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Option Name (e.g. Color)..."
                          value={newOptionName}
                          onChange={e => setNewOptionName(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddOptionName();
                            }
                          }}
                          className="bg-white dark:bg-slate-900 px-3.5 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-800 min-w-[180px]"
                        />
                        <button
                          type="button"
                          onClick={handleAddOptionName}
                          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-500 transition-colors cursor-pointer"
                        >
                          + Add Option
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {formData.variantOptions.map((opt, optIdx) => (
                        <div key={optIdx} className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              Option: <span className="text-blue-600 dark:text-cyan-400 font-black">{opt.name}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveOptionGroup(optIdx)}
                              className="text-xs text-red-500 hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {opt.values.map(val => (
                              <span
                                key={val}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold border border-slate-200 dark:border-slate-700"
                              >
                                {val}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveOptionValue(optIdx, val)}
                                  className="hover:text-red-500 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                            <input
                              type="text"
                              placeholder={`Add value...`}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddOptionValue(optIdx, (e.target as HTMLInputElement).value);
                                  (e.target as HTMLInputElement).value = '';
                                }
                              }}
                              className="bg-slate-50 dark:bg-slate-950 px-3 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-800 min-w-[120px]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={handleGenerateVariants}
                        className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-2 cursor-pointer transition-all"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Combinations Matrix</span>
                      </button>
                    </div>
                  </div>

                  {/* High Density Variant Matrix Table */}
                  {formData.variants.length > 0 && (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                      <div className="p-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <div className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                            Generated Variant Matrix ({formData.variants.length} SKU Combinations)
                          </div>
                          <div className="text-xs text-slate-500">Granular pricing, independent stock nodes, and barcode tracking</div>
                        </div>
                        <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-cyan-400">
                          Total Variant Stock: {formData.stock} units
                        </span>
                      </div>

                      {/* ── Batch Controls Ribbon ── */}
                      <div className="px-4 py-3 bg-indigo-50/50 dark:bg-indigo-950/20 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase text-slate-500 mr-1">Batch Actions:</span>
                        <button type="button" onClick={handleBatchVariantPrice}
                          className="text-[11px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer transition-all flex items-center gap-1">
                          <DollarSign className="w-3 h-3" /> Apply Base Price to All
                        </button>
                        <button type="button" onClick={() => handleBatchVariantMarkup(5)}
                          className="text-[11px] px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer transition-all">
                          +5% Markup All
                        </button>
                        <button type="button" onClick={() => handleBatchVariantMarkup(-5)}
                          className="text-[11px] px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer transition-all">
                          -5% Discount All
                        </button>
                        <div className="flex items-center gap-1.5 ml-auto">
                          <span className="text-[10px] text-slate-500 font-semibold">Uniform Stock:</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="qty"
                            className="w-16 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono text-center"
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const qty = parseInt((e.target as HTMLInputElement).value, 10);
                                if (!isNaN(qty)) handleBatchVariantStock(qty);
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={e => {
                              const inp = (e.currentTarget.previousElementSibling as HTMLInputElement);
                              const qty = parseInt(inp?.value || '0', 10);
                              if (!isNaN(qty) && qty >= 0) handleBatchVariantStock(qty);
                            }}
                            className="text-[11px] px-2 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer"
                          >
                            Set All
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-100/50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400">
                            <tr>
                              <th className="py-3 px-4">Variant Title</th>
                              <th className="py-3 px-4">Variant SKU</th>
                              <th className="py-3 px-4">Barcode (EAN)</th>
                              <th className="py-3 px-4 text-right">Price (AED)</th>
                              <th className="py-3 px-4 text-right">Cost (AED)</th>
                              <th className="py-3 px-4 text-center">Stock</th>
                              <th className="py-3 px-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {formData.variants.map((v, i) => (
                              <tr key={v.id || i} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                                  {v.title}
                                </td>
                                <td className="py-3 px-4">
                                  <input
                                    type="text"
                                    value={v.sku}
                                    onChange={e => handleUpdateVariant(i, { sku: e.target.value })}
                                    className="bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg text-xs font-mono font-bold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 w-full min-w-[210px]"
                                  />
                                </td>
                                <td className="py-3 px-4">
                                  <input
                                    type="text"
                                    value={v.barcode || ''}
                                    onChange={e => handleUpdateVariant(i, { barcode: e.target.value })}
                                    className="bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-800 w-full min-w-[140px]"
                                  />
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <input
                                    type="number"
                                    value={v.price}
                                    onChange={e => handleUpdateVariant(i, { price: parseFloat(e.target.value) || 0 })}
                                    className="bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg text-xs font-mono font-bold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 w-28 text-right"
                                  />
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <input
                                    type="number"
                                    value={v.costPrice || ''}
                                    onChange={e => handleUpdateVariant(i, { costPrice: parseFloat(e.target.value) || 0 })}
                                    className="bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-800 w-28 text-right"
                                  />
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <input
                                    type="number"
                                    value={v.stock}
                                    onChange={e => handleUpdateVariant(i, { stock: parseInt(e.target.value, 10) || 0 })}
                                    className="bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-lg text-xs font-mono font-bold text-blue-600 dark:text-cyan-400 border border-slate-200 dark:border-slate-800 w-20 text-center"
                                  />
                                </td>
                                <td className="py-3 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteVariant(i)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                    title="Delete Variant"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-8 text-center space-y-3 bg-slate-50/50 dark:bg-slate-950/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  <Sparkles className="w-8 h-8 text-blue-600 mx-auto" />
                  <div className="text-sm font-bold text-slate-700 dark:text-slate-300">Single Standalone Hardware SKU</div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    This hardware model currently operates as a standalone SKU. Enable Multi-SKU mode to configure RAM, Storage, or Graphics options.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFormData(p => ({ ...p, hasVariants: true }))}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    Enable Multi-SKU Combinations
                  </button>
                </div>
              )}

              {/* Section 5 Footer Navigation */}
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('specs')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back: Specs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('logistics')}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm shadow-blue-600/20 cursor-pointer"
                >
                  <span>Next: Logistics & Compliance</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* SECTION 6: LOGISTICS, DIMENSIONS & COMPLIANCE */}
          {activeTab === 'logistics' && (
            <div id="section-logistics" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <Truck className="w-5 h-5 text-blue-600" />
                    <span>Logistics, Volumetric Shipping & GCC Customs</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Packaging dimensions, volumetric weight calculation, HS tariff codes, and warranty terms.
                  </p>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-cyan-400 border border-blue-200 dark:border-blue-800">
                  Step 6
                </span>
              </div>

              {/* Physical Goods Toggle */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Physical Hardware Parcel</div>
                  <div className="text-[11px] text-slate-500">Requires parcel dispatch, weight check, and customs airway bill</div>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData(p => ({ ...p, isPhysical: !p.isPhysical }))}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${formData.isPhysical ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${formData.isPhysical ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>

              {/* Dimensions & Weight Grid */}
              {formData.isPhysical && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Net Weight (kg)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.weight || ''}
                        onChange={e => setFormData({ ...formData, weight: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border border-slate-200 dark:border-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Length ({formData.dimensions.unit})
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={formData.dimensions.length}
                        onChange={e => setFormData({
                          ...formData,
                          dimensions: { ...formData.dimensions, length: parseFloat(e.target.value) || 0 },
                        })}
                        className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border border-slate-200 dark:border-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Width ({formData.dimensions.unit})
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={formData.dimensions.width}
                        onChange={e => setFormData({
                          ...formData,
                          dimensions: { ...formData.dimensions, width: parseFloat(e.target.value) || 0 },
                        })}
                        className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border border-slate-200 dark:border-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Height ({formData.dimensions.unit})
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={formData.dimensions.height}
                        onChange={e => setFormData({
                          ...formData,
                          dimensions: { ...formData.dimensions, height: parseFloat(e.target.value) || 0 },
                        })}
                        className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border border-slate-200 dark:border-slate-800"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          HS Tariff Code
                        </label>
                        <span className="text-[10px] text-slate-400">GCC Customs</span>
                      </div>
                      <input
                        type="text"
                        placeholder="8471.30.01"
                        value={formData.hsCode || ''}
                        onChange={e => setFormData({ ...formData, hsCode: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs font-mono font-bold border border-slate-200 dark:border-slate-800"
                      />
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {[
                          { code: '8471.30.01', label: 'Laptop' },
                          { code: '8471.50.00', label: 'Desktop / Server' },
                          { code: '8473.30.00', label: 'GPU / Parts' },
                          { code: '8523.51.00', label: 'SSD' },
                        ].map(hs => (
                          <button
                            key={hs.code}
                            type="button"
                            onClick={() => setFormData(p => ({ ...p, hsCode: hs.code }))}
                            className={`text-[9px] px-1.5 py-0.5 rounded font-mono transition-colors cursor-pointer ${formData.hsCode === hs.code ? 'bg-blue-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'}`}
                          >
                            {hs.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Volumetric Weight Calculator Advice */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-4 text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-cyan-400">
                        <Truck className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">Courier Billable Weight: </span>
                        <span className="font-mono font-black text-blue-600 dark:text-cyan-400">{volumetricMetrics.billableWeight} kg</span>
                        <span className="text-slate-400 ml-1.5">
                          (Volumetric: {volumetricMetrics.volWeight} kg vs Actual: {formData.weight || 0} kg)
                        </span>
                      </div>
                    </div>

                    <span className="text-[11px] text-slate-400">
                      DHL / Aramex standard volumetric divisor (5000)
                    </span>
                  </div>
                </div>
              )}

              {/* Warranty & Condition Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Hardware Condition
                  </label>
                  <select
                    value={formData.condition}
                    onChange={e => setFormData({ ...formData, condition: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                  >
                    {CONDITION_OPTIONS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Official Warranty Coverage Tier
                  </label>
                  <select
                    value={formData.warranty}
                    onChange={e => {
                      const val = e.target.value;
                      const match = val.match(/(\d+)\s*Year/i);
                      const yrs = match ? parseInt(match[1], 10) : 3;
                      setFormData({ ...formData, warranty: val, warrantyYears: yrs });
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-950 px-4 py-2.5 rounded-xl text-xs text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                  >
                    {WARRANTY_OPTIONS.map(w => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Section 6 Footer Navigation */}
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('variants')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back: Variants</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveProduct()}
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-sm shadow-blue-600/25 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{mode === 'edit' ? 'Save Changes' : (portal === 'reseller' ? 'Submit SKU for Review' : 'Publish Hardware SKU')}</span>
                </button>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* ===================== RIGHT SIDEBAR (4 COLS) ===================== */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          {/* SIDEBAR CARD 1: LIVE STOREFRONT PRODUCT CARD PREVIEW + FX SIMULATOR */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-blue-600" /> Live Preview Studio
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
                Live Mockup
              </span>
            </div>

            {/* FX Currency Simulator Pills */}
            <div className="space-y-2.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Multi-Currency FX Simulator</span>
              <div className="grid grid-cols-4 gap-1.5">
                {(Object.entries(FX_RATES) as [keyof typeof FX_RATES, typeof FX_RATES[keyof typeof FX_RATES]][]).map(([cur, info]) => {
                  const isSelected = previewCurrency === cur;
                  const displayLabel = info.symbol !== cur ? `${info.symbol} ${cur}` : cur;
                  return (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setPreviewCurrency(cur)}
                      className={`px-2 py-1.5 rounded-xl text-[10px] font-black transition-all cursor-pointer text-center ${isSelected
                          ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/25'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                    >
                      {displayLabel}
                    </button>
                  );
                })}
              </div>
              <div className="text-center pt-1 pb-0.5">
                <div className="text-2xl font-mono font-black text-blue-600 dark:text-cyan-400 tracking-tight">
                  {formatFxPrice(formData.price, previewCurrency)}
                </div>
                <div className="text-[10px] font-medium text-slate-400 mt-0.5">
                  Simulated Customer Price ({previewCurrency})
                </div>
              </div>
            </div>

            {/* The Actual Mock Product Card — Automatically Theme Adaptive */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-sm hover:shadow-md transition-all">
              <div className="aspect-video relative overflow-hidden bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                {formData.primaryImage && productImageUrl(formData.primaryImage) && failedPreviewUrl !== getSafeImageUrl(formData.primaryImage) ? (
                  <img
                    src={getSafeImageUrl(formData.primaryImage)}
                    alt={formData.title ? formData.title.replace(/[<>'"]/g, '') : 'Product Preview'}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    key={getSafeImageUrl(formData.primaryImage)}
                              onError={e => setFailedPreviewUrl(e.currentTarget.getAttribute('src'))}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900/60 text-slate-400 gap-2 p-4 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 shadow-xs border border-blue-200/60 dark:border-blue-800/60 flex items-center justify-center text-blue-600 dark:text-cyan-400">
                      {getCategoryIcon(formData.categoryId, 'w-6 h-6')}
                    </div>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {formData.title || formData.categoryName || 'Hardware SKU'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Hardware icon placeholder (add photo in Step 1 to preview real image)
                    </span>
                  </div>
                )}
                <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-slate-900/80 dark:bg-slate-900/90 text-white text-[10px] font-black tracking-wider uppercase backdrop-blur-md border border-white/10 shadow-sm">
                  {formData.brandName || 'Brand'}
                </div>
                {formData.discountPercentage > 0 && (
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black tracking-wider shadow-sm">
                    -{formData.discountPercentage}%
                  </div>
                )}
                <div className={`absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg text-[10px] font-bold backdrop-blur-md shadow-sm ${formData.stock > 0 ? 'bg-emerald-600/90 text-white' : 'bg-rose-600/90 text-white'
                  }`}>
                  {formData.stock > 0 ? `In Stock (${formData.stock})` : 'Out of Stock'}
                </div>
              </div>

              <div className="p-4 space-y-2.5 bg-white dark:bg-slate-950">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-amber-400 text-xs">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span className="text-[11px] font-black ml-1 text-slate-700 dark:text-slate-200">
                      5.0
                    </span>
                  </div>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/60 dark:border-slate-700/60">
                    {formData.condition || 'Brand New'}
                  </span>
                </div>

                <div className="text-xs font-black text-slate-900 dark:text-white line-clamp-2 leading-snug">
                  {formData.title || 'Hardware Product Title'}
                </div>

                <div className="flex items-baseline gap-2 flex-wrap pt-0.5">
                  <span className="text-base font-black font-mono text-blue-600 dark:text-cyan-400">
                    {formatFxPrice(formData.price, previewCurrency)}
                  </span>
                  {formData.originalPrice > formData.price && (
                    <span className="text-xs line-through text-slate-400 font-mono">
                      {formatFxPrice(formData.originalPrice, previewCurrency)}
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                    ({formData.chargeTax ? 'incl. 5% VAT' : '0% Tax'})
                  </span>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    {formData.warrantyYears}Y Warranty
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[120px]">
                    {formData.sku}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* SIDEBAR CARD 2: SKU QUALITY & COMPLETENESS SCORE */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" /> Catalog Readiness Score
              </span>
              <span className={`text-xs font-mono font-black ${completeness.percentage >= 80 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                }`}>
                {completeness.percentage}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${completeness.percentage >= 80 ? 'bg-emerald-600' : 'bg-blue-600'}`}
                  style={{ width: `${completeness.percentage}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400 flex justify-between">
                <span>{completeness.passedCount} of {completeness.total} parameters passed</span>
                <span>{completeness.percentage >= 80 ? 'Ready to Publish' : 'Needs Details'}</span>
              </div>
            </div>

            {/* Checklist */}
            <div className="space-y-2 pt-1">
              {completeness.checks.map(check => (
                <button
                  type="button"
                  key={check.id}
                  onClick={() => {
                    if (check.id === 'title' || check.id === 'sku' || check.id === 'image') setActiveTab('general');
                    else if (check.id === 'price') setActiveTab('pricing');
                    else if (check.id === 'stock') setActiveTab(portal === 'admin' ? 'pricing' : 'inventory');
                    else if (check.id === 'specs') setActiveTab('specs');
                    else if (check.id === 'shipping') setActiveTab('logistics');
                  }}
                  className="w-full flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 p-1.5 rounded-lg transition-colors text-left cursor-pointer group"
                  title="Click to jump to section"
                >
                  <span className={check.passed ? 'text-slate-700 dark:text-slate-300 font-medium group-hover:text-blue-600' : 'text-slate-400 group-hover:text-blue-600'}>
                    {check.label}
                  </span>
                  {check.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0 group-hover:bg-blue-600" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* SIDEBAR CARD 3: TAXONOMY & FACETED CHIPS */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" /> Collections & Tags
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                {formData.collections.length + formData.tags.length} assigned
              </span>
            </div>

            {/* Collections */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Catalog Collections
              </label>
              <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 min-h-[42px]">
                {formData.collections.map(c => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-cyan-300 text-[11px] font-bold"
                  >
                    {c}
                    <button type="button" onClick={() => handleRemoveCollection(c)} className="hover:text-red-500">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder="+ Add collection..."
                  value={collectionInput}
                  onChange={e => setCollectionInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCollection(collectionInput);
                    }
                  }}
                  className="bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none p-1 flex-1 min-w-[100px]"
                />
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Search & Filter Tags
              </label>
              <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 min-h-[42px]">
                {formData.tags.map(t => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold"
                  >
                    #{t}
                    <button type="button" onClick={() => handleRemoveTag(t)} className="hover:text-red-500">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder="+ Add tag..."
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag(tagInput);
                    }
                  }}
                  className="bg-transparent text-xs text-slate-800 dark:text-slate-200 focus:outline-none p-1 flex-1 min-w-[80px]"
                />
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
