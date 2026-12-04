// Resilient fallback data for standalone Next.js deployment (Vercel serverless runtime)
import {
  Product,
  HeroHighlight,
  EnterpriseSolution,
  HardwareBenchmarkCategory,
  ClientTestimonial,
  BentoFeature,
  BuilderPreset,
  Coupon,
  StoreSettings,
  HomePageContent,
  User,
  Reseller
} from '@/types';
import { DEFAULT_CATEGORIES, DEFAULT_BRANDS } from './default-taxonomy';
import { getAllCatalogProducts } from './catalog-service';

export const FALLBACK_PRODUCTS: Product[] = getAllCatalogProducts();

export const FALLBACK_HERO_HIGHLIGHTS: HeroHighlight[] = [
  {
    "id": "hero_gpu",
    "tabLabel": "GPU",
    "name": "ASUS ROG Strix RTX 4090 OC 24GB",
    "brand": "ASUS ROG",
    "category": "Graphics Processing Unit (GPU)",
    "badge": "AI & Render Flagship",
    "iconName": "Zap",
    "specs": [
      {
        "label": "Architecture",
        "value": "Ada Lovelace 4nm"
      },
      {
        "label": "VRAM",
        "value": "24GB GDDR6X 384-bit"
      },
      {
        "label": "CUDA Cores",
        "value": "16,384 Cores"
      },
      {
        "label": "TDP Power",
        "value": "450W (1000W Req)"
      }
    ],
    "matchQueries": [
      "rtx 4090",
      "4090",
      "rtx-4090",
      "geforce"
    ],
    "defaultImage": "/images/hero_rtx4090.webp",
    "defaultPrice": 7499,
    "tagline": "World-leading graphics compute for 4K ray tracing & LLM inference.",
    "powerRating": "450W TDP",
    "order": 1,
    "isActive": true
  },
  {
    "id": "hero_cpu",
    "tabLabel": "CPU",
    "name": "Intel Core i9-14900K 24-Core Desktop CPU",
    "brand": "Intel",
    "category": "Processor (CPU)",
    "badge": "Compute Benchmark King",
    "iconName": "Cpu",
    "specs": [
      {
        "label": "Cores / Threads",
        "value": "24C (8P+16E) / 32T"
      },
      {
        "label": "Max Frequency",
        "value": "Up to 6.0 GHz"
      },
      {
        "label": "Socket Type",
        "value": "LGA1700 (Z790)"
      },
      {
        "label": "Memory Support",
        "value": "DDR5 5600 / DDR4"
      }
    ],
    "matchQueries": [
      "14900k",
      "i9-14900k",
      "intel core i9"
    ],
    "defaultImage": "https://intelcorp.scene7.com/is/image/intelcorp/intel-core-i9-badge-1920x1080:1080-1080?fmt=png8-alpha&dpr=off",
    "defaultPrice": 2099,
    "tagline": "Extreme single-thread frequency and 32-thread multi-tasking power.",
    "powerRating": "253W Max",
    "order": 2,
    "isActive": true
  },
  {
    "id": "hero_server",
    "tabLabel": "SERVER",
    "name": "Dell PowerEdge R760 2U Rackmount Server",
    "brand": "Dell Technologies",
    "category": "Enterprise Server Node",
    "badge": "Mission-Critical Node",
    "iconName": "Server",
    "specs": [
      {
        "label": "Dual Socket",
        "value": "Intel Xeon Scalable 4th Gen"
      },
      {
        "label": "Memory",
        "value": "Up to 8TB DDR5 ECC Reg"
      },
      {
        "label": "Form Factor",
        "value": "2U Rack with iDRAC9"
      },
      {
        "label": "Redundancy",
        "value": "Dual 1400W Titanium"
      }
    ],
    "matchQueries": [
      "poweredge",
      "r760",
      "rack server",
      "dell poweredge"
    ],
    "defaultImage": "/products/dell-r760.webp",
    "defaultPrice": 18499,
    "tagline": "Redundant high-density virtualization and enterprise database compute.",
    "powerRating": "Dual 1400W",
    "order": 3,
    "isActive": true
  },
  {
    "id": "hero_ssd",
    "tabLabel": "SSD",
    "name": "Samsung 990 PRO 4TB PCIe 4.0 NVMe SSD",
    "brand": "Samsung Semiconductor",
    "category": "High-Throughput Storage",
    "badge": "Gen4 Speed Benchmark",
    "iconName": "HardDrive",
    "specs": [
      {
        "label": "Seq. Read Speed",
        "value": "Up to 7,450 MB/s"
      },
      {
        "label": "Seq. Write Speed",
        "value": "Up to 6,900 MB/s"
      },
      {
        "label": "Controller",
        "value": "Samsung Pascal Controller"
      },
      {
        "label": "Durability",
        "value": "2,400 TBW 5-Year"
      }
    ],
    "matchQueries": [
      "990 pro",
      "samsung 990",
      "990-pro"
    ],
    "defaultImage": "https://images.samsung.com/is/image/samsung/p6pim/us/mz-v9p4t0b-am/gallery/us-nvme-ssd-mz-v9p4t0b-am-----pro---tb-ssd-nvme--m---black-551140993?$product-details-jpg$",
    "defaultPrice": 1699,
    "tagline": "Instant boot times, sub-second 4K video asset scrubbing, and gaming speed.",
    "powerRating": "7.8W Max",
    "order": 4,
    "isActive": true
  }
];

export const FALLBACK_ENTERPRISE_SOLUTIONS: EnterpriseSolution[] = [
  {
    "id": "sol_ai",
    "title": "AI, LLM & Deep Learning Workstations",
    "badge": "Compute Dense",
    "badgeColor": "bg-purple-500/15 border-purple-500/30 text-purple-600 dark:text-purple-300",
    "glowColor": "from-purple-600/5 to-transparent",
    "borderColor": "group-hover:border-purple-500/50",
    "iconName": "BrainCircuit",
    "benchmarkScore": "120 TFLOPS Tensor Compute",
    "description": "Dedicated high-performance compute architectures engineered for local LLM inference, Stable Diffusion, and PyTorch/CUDA training clusters with zero thermal throttling.",
    "specs": [
      "Multi-GPU PCIe 5.0 x16 Topology with RTX 4090 / RTX 6000 Ada",
      "Direct Die & 360mm AIO Liquid Cooling with 1200W+ Platinum PSUs",
      "Up to 192GB DDR5 Dual/Quad-Channel Low-Latency Workstation RAM",
      "Direct GCC On-Site Setup and 5-Year Hardware Replacement"
    ],
    "popularSku": "Intel i9-14900K + RTX 4090 24GB AI Tower",
    "skuPrice": "From AED 14,899",
    "link": "/products?search=4090",
    "order": 1,
    "isActive": true
  },
  {
    "id": "sol_servers",
    "title": "Mission-Critical Virtualization & Rack Servers",
    "badge": "2U Rackmount Node",
    "badgeColor": "bg-tech-blue/15 border-tech-blue/30 text-tech-blue dark:text-tech-cyan",
    "glowColor": "from-blue-600/5 to-transparent",
    "borderColor": "group-hover:border-tech-blue/50",
    "iconName": "Server",
    "benchmarkScore": "99.999% HA Uptime Architecture",
    "description": "Enterprise 1U and 2U rack nodes for VMware ESXi, Proxmox, and Kubernetes clusters with hot-swap U.2 NVMe drives and redundant titanium power supplies.",
    "specs": [
      "Dual Socket 4th Gen Intel Xeon Scalable / AMD EPYC 9004",
      "Hot-Swap NVMe Gen4 Backplanes with hardware RAID 0/1/5/10",
      "Integrated Lights-Out Management (iDRAC9 Enterprise / IPMI 2.0)",
      "Dual 1400W+ 80 PLUS Titanium Hot-Plug Redundant PSUs"
    ],
    "popularSku": "Dell PowerEdge R760 2U Dual Xeon Node",
    "skuPrice": "From AED 18,499",
    "link": "/products?search=poweredge",
    "order": 2,
    "isActive": true
  },
  {
    "id": "sol_networking",
    "title": "100GbE Switching & Enterprise PoE+ Fabric",
    "badge": "Zero-Latency Core",
    "badgeColor": "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-300",
    "glowColor": "from-emerald-600/5 to-transparent",
    "borderColor": "group-hover:border-emerald-500/50",
    "iconName": "Network",
    "benchmarkScore": "100Gbps Sub-Microsecond Fabric",
    "description": "Carrier-grade Layer 3 managed fiber switching, multi-gigabit PoE+ distribution, and enterprise gateway security for data centers and commercial campuses.",
    "specs": [
      "48-Port Multi-Gigabit PoE+ (802.3bt 90W) with 100G QSFP28 Uplinks",
      "Non-Blocking Switching Fabric with Sub-Microsecond Latency",
      "Full L3 Routing (BGP, OSPF, VRF-Lite) and Zero-Touch Provisioning",
      "Dual Redundant Hot-Swappable Fans and Power Inverters"
    ],
    "popularSku": "Cisco Catalyst 9300 48P PoE+ Fiber Switch",
    "skuPrice": "From AED 7,299",
    "link": "/products?search=cisco",
    "order": 3,
    "isActive": true
  }
];

export const FALLBACK_BENCHMARKS: HardwareBenchmarkCategory[] = [
  {
    "id": "bench_cpu",
    "label": "CPU Multithread Compute",
    "iconName": "Cpu",
    "title": "Cinebench 2024 Multi-Core Rendering Benchmark",
    "metric": "Points (Higher is Better)",
    "benchmarks": [
      {
        "name": "Intel Core i9-14900K (24C/32T 6.0GHz)",
        "score": 2280,
        "maxScore": 2400,
        "isTop": true,
        "badge": "Flagship"
      },
      {
        "name": "AMD Ryzen 9 7950X (16C/32T 5.7GHz)",
        "score": 2160,
        "maxScore": 2400
      },
      {
        "name": "Intel Core i7-14700K (20C/28T 5.6GHz)",
        "score": 1940,
        "maxScore": 2400
      },
      {
        "name": "Intel Core i9-13900K (24C/32T 5.8GHz)",
        "score": 2190,
        "maxScore": 2400
      }
    ],
    "note": "Tested on Z790 motherboard with 64GB DDR5-6000MHz memory and 360mm liquid AIO.",
    "order": 1,
    "isActive": true
  },
  {
    "id": "bench_gpu",
    "label": "GPU AI & 3D Rendering",
    "iconName": "Zap",
    "title": "3DMark TimeSpy Extreme Graphics Score",
    "metric": "Graphics Points (Higher is Better)",
    "benchmarks": [
      {
        "name": "NVIDIA GeForce RTX 4090 24GB GDDR6X",
        "score": 19850,
        "maxScore": 21000,
        "isTop": true,
        "badge": "1st in Class"
      },
      {
        "name": "NVIDIA GeForce RTX 4080 Super 16GB",
        "score": 14200,
        "maxScore": 21000
      },
      {
        "name": "NVIDIA GeForce RTX 4070 Ti Super 16GB",
        "score": 11950,
        "maxScore": 21000
      },
      {
        "name": "NVIDIA GeForce RTX 3090 24GB (Previous Gen)",
        "score": 10400,
        "maxScore": 21000
      }
    ],
    "note": "Direct 4K rasterization and ray-tracing performance tested with DLSS 3.5 frame gen.",
    "order": 2,
    "isActive": true
  },
  {
    "id": "bench_storage",
    "label": "NVMe Gen4/Gen5 Throughput",
    "iconName": "HardDrive",
    "title": "Sequential Read Speed Benchmark (CrystalDiskMark)",
    "metric": "MB/s (Higher is Better)",
    "benchmarks": [
      {
        "name": "Samsung 990 PRO 2TB PCIe 4.0 NVMe",
        "score": 7450,
        "maxScore": 8000,
        "isTop": true,
        "badge": "7,450 MB/s"
      },
      {
        "name": "Crucial T500 2TB PCIe 4.0 NVMe",
        "score": 7300,
        "maxScore": 8000
      },
      {
        "name": "Samsung 980 PRO 1TB PCIe 4.0 NVMe",
        "score": 7000,
        "maxScore": 8000
      },
      {
        "name": "Standard SATA 2.5\" SSD",
        "score": 550,
        "maxScore": 8000
      }
    ],
    "note": "Direct PCIe Gen 4.0 x4 M.2 slot test on aluminum thermal heatsink.",
    "order": 3,
    "isActive": true
  }
];

export const FALLBACK_TESTIMONIALS: ClientTestimonial[] = [
  {
    "id": "test_1",
    "name": "Tariq Al-Mansoor",
    "initials": "TA",
    "role": "Head of Infrastructure",
    "company": "Dubai Silicon Oasis AI Hub",
    "rating": 5,
    "workload": "8x RTX 4090 Deep Learning Node",
    "text": "NexTech delivered our AI training workstations within 24 hours to our Silicon Oasis facility. The pre-tested thermal burn-in saved us days of QA, and their live socket validator is the best tool in the GCC.",
    "badge": "Verified Enterprise Client",
    "avatarColor": "bg-blue-600",
    "order": 1,
    "isActive": true
  },
  {
    "id": "test_2",
    "name": "Dr. Faisal Al-Husseini",
    "initials": "FH",
    "role": "Principal Systems Architect",
    "company": "Riyadh Cloud & Data Center",
    "rating": 5,
    "workload": "Dell PowerEdge R760 2U Dual Xeon Cluster",
    "text": "Procuring high-density rack servers used to take 6 weeks through traditional distributors. NexTech provided transparent pricing, automated VAT invoices, and insured logistics directly to Riyadh.",
    "badge": "Tier-1 Reseller Partner",
    "avatarColor": "bg-purple-600",
    "order": 2,
    "isActive": true
  },
  {
    "id": "test_3",
    "name": "Elena Rostova",
    "initials": "ER",
    "role": "Lead Unreal Engine Developer",
    "company": "Abu Dhabi Hub71 VFX Studio",
    "rating": 5,
    "workload": "Intel i9-14900K 64GB DDR5 CAD Rigs",
    "text": "The PC Builder studio made configuring 12 animation workstations effortless. Every component fit perfectly with zero clearance or power supply issues. Customer service is top-notch.",
    "badge": "Verified Commercial Buyer",
    "avatarColor": "bg-emerald-600",
    "order": 3,
    "isActive": true
  }
];

export const FALLBACK_BENTO_FEATURES: BentoFeature[] = [
  {
    "id": "feat_logistics",
    "title": "Insured Regional Express Dispatch & Real-Time Tracking",
    "subtitle": "Insured GCC Freight",
    "description": "Complimentary insured delivery on all hardware orders exceeding AED 500. Same-day dispatch across Dubai & Abu Dhabi, with guaranteed 24-48 hour regional express transit to Riyadh, Doha, Kuwait, Muscat, and Manama.",
    "tag": "GCC EXPRESS LOGISTICS",
    "iconName": "Truck",
    "gridSpan": 7,
    "stats": [
      {
        "label": "Zero-Loss Protection",
        "value": "100% Insured"
      },
      {
        "label": "UAE Direct Hubs",
        "value": "Same-Day"
      },
      {
        "label": "GPS Route Tracking",
        "value": "Real-Time"
      }
    ],
    "order": 1,
    "isActive": true
  },
  {
    "id": "feat_credit",
    "title": "Net-30 Enterprise Credit & Digital Wallet Settlement",
    "subtitle": "Corporate Billing",
    "description": "Streamlined procurement for system integrators with automated Zakat/VAT compliant invoices, escrow settlement, and instant wallet balance margin top-ups.",
    "tag": "RESELLER TERMS",
    "iconName": "CreditCard",
    "gridSpan": 5,
    "ctaText": "Apply for Enterprise Terms",
    "ctaLink": "/login",
    "order": 2,
    "isActive": true
  },
  {
    "id": "feat_stress_test",
    "title": "24-Hour Prime95 & FurMark Thermal Burn-In",
    "subtitle": "Quality Assurance",
    "description": "Every assembled workstation and rack server node undergoes sustained load testing to verify VRM thermal efficiency and eliminate hardware defects before handover.",
    "tag": "24H TORTURE TEST",
    "iconName": "Flame",
    "gridSpan": 5,
    "statusBadge": "Certified Stable (0.02% Failure Rate)",
    "order": 3,
    "isActive": true
  },
  {
    "id": "feat_ai_specialist",
    "title": "Enterprise AI Hardware Specialist & Live Technical Support",
    "subtitle": "AI Engineering",
    "description": "Calculate PCIe lane distribution, check cooler clearances, or verify DDR5 ECC memory timings instantly with our datasheet-trained assistant and senior hardware engineering staff.",
    "tag": "24/7 AI SPECIALIST",
    "iconName": "Bot",
    "gridSpan": 7,
    "statusBadge": "Sub-second Datasheet Lookup • AI Engine Online",
    "order": 4,
    "isActive": true
  }
];

export const FALLBACK_BUILDER_PRESETS: BuilderPreset[] = [
  {
    "id": "preset_ai_extreme",
    "name": "AI & Deep Learning Station",
    "socket": "LGA1700 (Z790)",
    "cpu": "Intel Core i9-14900K (24C/32T)",
    "gpu": "NVIDIA RTX 4090 24GB GDDR6X",
    "ram": "64GB DDR5 6000MHz CL30",
    "psuWatts": 1200,
    "estTotalWatts": 740,
    "headroomPercent": 38,
    "order": 1,
    "isActive": true
  },
  {
    "id": "preset_render_studio",
    "name": "3D CAD & Unreal Engine Rig",
    "socket": "AM5 (X670E)",
    "cpu": "AMD Ryzen 9 7950X (16C/32T)",
    "gpu": "NVIDIA RTX 4080 Super 16GB",
    "ram": "32GB DDR5 6000MHz Low-Latency",
    "psuWatts": 1000,
    "estTotalWatts": 580,
    "headroomPercent": 42,
    "order": 2,
    "isActive": true
  },
  {
    "id": "preset_enterprise_node",
    "name": "Virtualization & High-TDP Node",
    "socket": "LGA4677 Xeon",
    "cpu": "Intel Xeon Platinum 8480+ (56C)",
    "gpu": "NVIDIA RTX A6000 48GB ECC",
    "ram": "128GB DDR5 ECC Registered",
    "psuWatts": 1600,
    "estTotalWatts": 980,
    "headroomPercent": 39,
    "order": 3,
    "isActive": true
  }
];

export const FALLBACK_COUPON: Coupon = {
  "id": "coupon_tech10",
  "code": "TECH10",
  "title": "Save AED 100 on Enterprise Orders Over AED 1000",
  "badgeText": "GCC Direct Enterprise Promotion",
  "description": "Apply this verified promotional voucher at checkout or wallet settlement to receive an instant margin deduction on all workstations, processors, and rack servers.",
  "ctaText": "Apply to Catalog",
  "ctaLink": "/products",
  "discountType": "PERCENTAGE",
  "discountValue": 10,
  "minOrderAmount": 1000,
  "maxDiscountAmount": 500,
  "usageLimit": 1000,
  "usageCount": 42,
  "perUserLimit": 2,
  "customerEligibility": "ALL",
  "startDate": "2026-01-01T00:00:00Z",
  "endDate": "2026-12-31T23:59:59Z",
  "showOnLandingPage": true,
  "isActive": true
};

export const FALLBACK_COUPONS: Coupon[] = [
  FALLBACK_COUPON,
  {
    "id": "coupon_summer50",
    "code": "SUMMER50",
    "title": "AED 50 Flat Discount on Workstation Orders Over AED 500",
    "badgeText": "Seasonal Hardware Incentive",
    "description": "Enjoy an instant AED 50 flat margin deduction across all retail components, gaming GPUs, and high-frequency memory kits.",
    "ctaText": "Explore Components",
    "ctaLink": "/products",
    "discountType": "FIXED",
    "discountValue": 50,
    "minOrderAmount": 500,
    "maxDiscountAmount": 50,
    "usageLimit": 500,
    "usageCount": 18,
    "perUserLimit": 1,
    "customerEligibility": "ALL",
    "startDate": "2026-01-01T00:00:00Z",
    "endDate": "2026-12-31T23:59:59Z",
    "showOnLandingPage": false,
    "isActive": true
  },
  {
    "id": "coupon_vip25",
    "code": "VIP25",
    "title": "25% Off Datacenter Racks & Enterprise Hardware",
    "badgeText": "Tier-1 Partner Exclusive",
    "description": "Exclusive enterprise deduction reserved for verified B2B procurement accounts and registered government contractors.",
    "ctaText": "Request B2B Quote",
    "ctaLink": "/quote",
    "discountType": "PERCENTAGE",
    "discountValue": 25,
    "minOrderAmount": 5000,
    "maxDiscountAmount": 2500,
    "usageLimit": 200,
    "usageCount": 12,
    "perUserLimit": 5,
    "customerEligibility": "B2B_ONLY",
    "startDate": "2026-01-01T00:00:00Z",
    "endDate": "2026-12-31T23:59:59Z",
    "showOnLandingPage": false,
    "isActive": true
  }
];

export const FALLBACK_STORE_SETTINGS: StoreSettings = {
  "storeName": "NexTech Systems",
  "supportEmail": "support@nextechsystems.ae",
  "supportPhone": "+971 4 800 6398",
  "defaultCurrency": "AED",
  "currencySymbol": "AED",
  "taxRate": 5,
  "standardShippingFee": 25,
  "freeShippingThreshold": 500,
  "address": "NexTech Systems Tower, Silicon Oasis Tech Park, Dubai, UAE",
  "taxRegistrationNumber": "TRN-100294819200003",
  "announcementText": "GCC EXPRESS DISPATCH: Free Insured Shipping on Workstations, CPUs & Servers over AED 500",
  "isAnnouncementActive": true,
  "isLandingDiscountBannerActive": true,
  "featuredLandingCouponCode": "TECH10",
  "invoiceStampUrl": "",
  "invoiceSignatureUrl": "",
  "signatoryName": "Eng. Tariq Al-Mansouri",
  "signatoryTitle": "Managing Director & Authorized Signatory",
  "showStampOnEBill": true,
  "showSignatureOnEBill": true,
  "invoiceTermsAndConditions": ""
};

export const FALLBACK_USERS: (User & { passwordHash?: string })[] = [];


export const FALLBACK_RESELLERS: Reseller[] = [];

export const FALLBACK_HOMEPAGE_CONTENT: HomePageContent = {
  heroHighlights: FALLBACK_HERO_HIGHLIGHTS,
  solutions: FALLBACK_ENTERPRISE_SOLUTIONS,
  benchmarks: FALLBACK_BENCHMARKS,
  testimonials: FALLBACK_TESTIMONIALS,
  features: FALLBACK_BENTO_FEATURES,
  builderPresets: FALLBACK_BUILDER_PRESETS,
  activeCoupon: FALLBACK_COUPON,
  storeSettings: FALLBACK_STORE_SETTINGS,
  stats: {
    totalProducts: 13,
    totalCategories: DEFAULT_CATEGORIES.length,
    totalBrands: DEFAULT_BRANDS.length,
    authorizedPartnersCount: 3,
  },
};
