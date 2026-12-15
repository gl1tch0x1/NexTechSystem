'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types';
import { useCart } from '@/lib/cart-context';
import { useCurrency } from '@/lib/currency-context';
import { useStoreSettings } from '@/lib/use-store-settings';
import { useProductEnquiry } from '@/lib/product-enquiry-context';
import { getProductAvailability } from '@/lib/product-availability';
import { getAuthenticProductImage, DEFAULT_PRODUCT_PLACEHOLDER } from '@/lib/product-image-url';
import {
  ShoppingCart,
  Heart,
  Star,
  Check,
  Zap,
  Sparkles,
  MessageCircle,
  Mail,
} from 'lucide-react';

export function ProductCard({ product }: { product: Product }) {
  const { addToCart, toggleWishlist, isInWishlist } = useCart();
  const { formatPrice, convertPrice, currentCurrency } = useCurrency();
  const { whatsappNumber: dbWhatsApp, inquiryEmail: dbEmail, storeName } = useStoreSettings();
  const { openEnquiry } = useProductEnquiry();
  const contactWhatsApp = (product as any).contactWhatsApp || dbWhatsApp || '';
  const contactEmail = (product as any).contactEmail || dbEmail || '';
  const [justAdded, setJustAdded] = useState(false);
  const [showInquiryForm, setShowInquiryForm] = useState(false);
  const [inquiryQty, setInquiryQty] = useState(1);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryNote, setInquiryNote] = useState('');
  const inWishlist = isInWishlist(product.id);

  const price = product.salePrice || product.price;
  const originalPrice = product.compareAtPrice || (product.salePrice ? product.price : null);
  const discountPercent = originalPrice && originalPrice > price
    ? Math.round(((originalPrice - price) / originalPrice) * 100)
    : 0;

  const availability = getProductAvailability(product);
  const isOutOfStock = availability.isOutOfStock;
  const isLowStock = availability.isLowStock;

  const convertedPrice = convertPrice(price);
  const formattedPriceAmount = convertedPrice.toLocaleString('en-US', {
    minimumFractionDigits: currentCurrency.decimals,
    maximumFractionDigits: currentCurrency.decimals,
  });

  // Extract key technical spec values with intelligent prioritization & clean label formatting
  const specEntries = useMemo(() => {
    const raw = product.specifications || {};
    const ignoredKeys = new RegExp(
      '^(condition|status|category|brand|model|sku|weight|dimensions|dimension|warranty|origin|part number|type|item condition|overview)$',
      'i'
    );
    const priorityKeys = ['processor', 'cpu', 'ram', 'memory', 'storage', 'capacity', 'ssd', 'gpu', 'graphics', 'display', 'screen'];

    const entries: { key: string; label: string; priority: number }[] = [];

    for (const [k, v] of Object.entries(raw)) {
      if (!v || (typeof v !== 'string' && typeof v !== 'number')) continue;
      const keyClean = k.trim();
      const valClean = String(v).trim();
      if (!valClean || ignoredKeys.test(keyClean)) continue;
      if (/^(brand new|factory sealed|used|refurbished|brand new \(factory sealed\))$/i.test(valClean)) continue;

      let label = valClean;
      const lowerKey = keyClean.toLowerCase();
      if (lowerKey.includes('core') && !label.toLowerCase().includes('core')) {
        label = `${label} Cores`;
      } else if (lowerKey.includes('thread') && !label.toLowerCase().includes('thread')) {
        label = `${label} Threads`;
      }

      if (label.length > 20) {
        label = label.slice(0, 18) + '…';
      }

      const priorityIdx = priorityKeys.findIndex(pk => lowerKey.includes(pk));
      entries.push({
        key: keyClean,
        label,
        priority: priorityIdx !== -1 ? priorityIdx : 99,
      });
    }

    entries.sort((a, b) => a.priority - b.priority);
    return entries.slice(0, 2);
  }, [product.specifications]);

  // Clean brand name to avoid awkward truncation
  const cleanBrandName = product.brandName === 'Samsung Semiconductor'
    ? 'Samsung'
    : (product.brandName || '').replace(/ Semiconductor/i, '').trim();

  // Authentic hardware photography mapping (prioritizes user-added gallery & primary images)
  const displayImage = getAuthenticProductImage(product);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isOutOfStock) return;
    const added = addToCart(product, 1);
    if (added) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1800);
    }
  };

  const buildInquiryMessage = () => {
    const storeLabel = storeName || 'Sales Team';
    const name = inquiryName.trim() ? `I'm ${inquiryName.trim()}` : "I'm interested";
    const note = inquiryNote.trim() ? ` Additional note: ${inquiryNote.trim()}` : '';
    return `Hi ${storeLabel}, ${name} in ${product.name}. I'd like to inquire about ${inquiryQty} unit(s). Please let me know availability and pricing.${note}`;
  };

  const handleWhatsApp = (e: React.MouseEvent) => {
    e.preventDefault();
    const cleanNumber = (contactWhatsApp || '').replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(buildInquiryMessage());
    window.open(`https://wa.me/${cleanNumber}?text=${msg}`, '_blank');
  };

  const handleEmail = (e: React.MouseEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Inquiry: ${product.name}`);
    const body = encodeURIComponent(buildInquiryMessage());
    window.open(`mailto:${contactEmail}?subject=${subject}&body=${body}`, '_blank');
  };

  return (
    <div className="group relative bg-white dark:bg-[#0B101D] rounded-xl border border-slate-200/90 dark:border-slate-800/90 hover:border-blue-500/70 dark:hover:border-cyan-500/70 hover:shadow-xl dark:hover:shadow-2xl transition-all duration-200 flex flex-col justify-between overflow-hidden">
      {/* Top Image Stage Container */}
      <div className="relative aspect-[4/3] w-full bg-white dark:bg-slate-950 p-1.5 flex items-center justify-center overflow-hidden border-b border-slate-100 dark:border-slate-800/80">
        {/* Top Badges (Left) */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1.5 items-start">
          {isOutOfStock ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase tracking-wider bg-slate-900/90 text-white border border-slate-700 shadow-xs">
              Sold Out
            </span>
          ) : isLowStock ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase tracking-wider bg-amber-500 text-slate-950 font-black shadow-xs">
              Low Stock
            </span>
          ) : discountPercent > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase tracking-wider bg-rose-600 text-white shadow-xs">
              <Zap className="w-2.5 h-2.5 fill-current" />
              <span>-{discountPercent}%</span>
            </span>
          ) : null}
          {product.isFeatured && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-mono font-semibold uppercase tracking-wider bg-slate-900/90 text-slate-100 backdrop-blur-xs shadow-xs border border-white/10">
              <Sparkles className="w-2.5 h-2.5 text-amber-400" />
              <span>Featured</span>
            </span>
          )}
        </div>

        {/* Wishlist Button (Right) */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(product);
          }}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center transition-all ${
            inWishlist
              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-500 border border-rose-200 dark:border-rose-800 shadow-xs scale-105'
              : 'bg-slate-900/75 hover:bg-slate-900 text-slate-300 hover:text-rose-400 border border-white/10 backdrop-blur-xs shadow-2xs'
          }`}
          aria-label={inWishlist ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          title={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <Heart className={`w-3.5 h-3.5 ${inWishlist ? 'fill-current text-rose-500' : ''}`} />
        </button>

        {/* Product Image */}
        <Link href={`/products/${(product.slug || '').toLowerCase()}`} prefetch={true} className="w-full h-full flex items-center justify-center relative z-0">
          {displayImage.startsWith('data:') ? (
            <img
              src={displayImage}
              alt={product.name}
              title={product.name}
              width={800}
              height={600}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-contain filter drop-shadow-md group-hover:scale-108 transition-transform duration-500"
            />
          ) : (
            <Image
              src={displayImage}
              alt={product.name}
              title={product.name}
              width={800}
              height={600}
              sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 400px"
              loading="lazy"
              onError={(e) => {
                if (e.currentTarget.src !== DEFAULT_PRODUCT_PLACEHOLDER) {
                  e.currentTarget.src = DEFAULT_PRODUCT_PLACEHOLDER;
                }
              }}
              className="w-full h-full object-contain filter drop-shadow-md group-hover:scale-108 transition-transform duration-500"
            />
          )}
        </Link>
      </div>

      {/* Details Container */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3 bg-white dark:bg-[#0B101D]">
        <div className="space-y-2">
          {/* Brand & Category Row */}
          <div className="flex items-center justify-between gap-2 text-[11px] h-5 leading-none">
            {cleanBrandName ? (
              <Link
                href={`/products?brand=${encodeURIComponent(product.brandId || product.brandName)}`}
                className="font-mono font-bold text-[10px] tracking-wider text-blue-600 dark:text-cyan-400 uppercase bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-200/60 dark:border-blue-800/50 shrink-0 hover:underline"
                aria-label={`View all ${cleanBrandName} products`}
              >
                {cleanBrandName}
              </Link>
            ) : (
              <span />
            )}
            {product.categoryName && (
              <Link
                href={`/products?category=${encodeURIComponent(product.categoryId || product.categoryName)}`}
                className="text-slate-400 dark:text-slate-400 font-medium text-[11px] truncate text-right hover:text-blue-600 dark:hover:text-cyan-400 hover:underline transition-colors"
                aria-label={`View all ${product.categoryName} products`}
              >
                {product.categoryName}
              </Link>
            )}
          </div>

          {/* Product Name (Crisp font-heading with 2-line clamped height for perfect grid alignment) */}
          <h3 className="font-normal">
            <Link
              href={`/products/${(product.slug || '').toLowerCase()}`}
              prefetch={true}
              className="font-heading text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white line-clamp-2 min-h-[36px] group-hover:text-blue-600 dark:group-hover:text-cyan-400 transition-colors leading-snug block"
              title={product.name}
            >
              {product.name}
            </Link>
          </h3>

          {/* Technical Specs Tags (Uniform height for row alignment across cards) */}
          <div className="h-6 overflow-hidden flex items-center gap-1.5">
            {specEntries.map(({ key, label }: { key: string; label: string }) => (
              <span
                key={key}
                className="text-[9.5px] font-mono font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 truncate max-w-[120px] border border-slate-200/60 dark:border-slate-700/60"
                title={`${key}: ${label}`}
              >
                {label}
              </span>
            ))}
          </div>

          {/* Ratings & Stock Row */}
          <div className="flex items-center justify-between text-xs pt-0.5 h-5">
            {product.rating && product.rating > 0 && product.reviewCount && product.reviewCount > 0 ? (
              <div className="flex items-center gap-1.5">
                <div className="flex items-center text-amber-400">
                  <Star className="w-3.5 h-3.5 fill-current" />
                </div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono">
                  {product.rating.toFixed(1)}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  ({product.reviewCount})
                </span>
              </div>
            ) : (
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono truncate">
                {product.sku ? `SKU ${product.sku}` : ''}
              </span>
            )}

            {isOutOfStock ? (
              <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
                <span>Restock on Request</span>
              </span>
            ) : isLowStock ? (
              <span className="text-[10px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded-md font-mono">
                Low Stock
              </span>
            ) : (
              <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 font-mono flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                In Stock
              </span>
            )}
          </div>
        </div>

        {/* Pricing & Action Bar */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 mt-auto">
          {/* Price area */}
          {isOutOfStock ? (
            <div className="min-w-0 flex flex-col justify-center">
              <span className="text-xs sm:text-[13px] font-bold text-slate-700 dark:text-slate-300 font-mono tracking-tight whitespace-nowrap">
                Price on Request
              </span>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium truncate">
                  WhatsApp Enquiry
                </span>
              </div>
            </div>
          ) : isLowStock ? (
            <div className="min-w-0 flex flex-col justify-center">
              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 font-mono">
                Contact for Price
              </span>
              <div className="h-4 flex items-center mt-1">
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono select-none blur-[3px]">
                  ••••••
                </span>
              </div>
            </div>
          ) : (
            <div className="min-w-0 flex flex-col justify-center">
              <div className="flex items-baseline gap-1 whitespace-nowrap">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {currentCurrency.symbol}
                </span>
                <span className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white font-mono tracking-tight leading-none">
                  {formattedPriceAmount}
                </span>
              </div>
              <div className="h-4 flex items-center mt-1">
                {originalPrice && originalPrice > price ? (
                  <span className="text-[10.5px] text-slate-400 dark:text-slate-500 line-through font-mono leading-none">
                    {formatPrice(originalPrice)}
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium leading-none">
                    Official GCC Warranty
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Action button(s) */}
          {isOutOfStock ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                openEnquiry(product);
              }}
              className="h-9 px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5 bg-[#25D366] hover:bg-[#20bd5a] text-white shadow-xs shadow-emerald-500/20 active:scale-95 shrink-0"
              title="Enquire on WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0 fill-white/20" />
              <span>Enquire</span>
            </button>
          ) : isLowStock ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); setShowInquiryForm(v => !v); }}
                className="h-10 px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5 shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95"
                title="Inquire via WhatsApp"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); setShowInquiryForm(v => !v); }}
                className="h-10 px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5 shadow-xs bg-transparent border border-blue-500 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 active:scale-95"
                title="Inquire via Email"
              >
                <Mail className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              disabled={isOutOfStock}
              onClick={handleAddToCart}
              className={`h-10 px-4 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer shrink-0 flex items-center justify-center gap-1.5 shadow-xs ${
                justAdded
                  ? 'bg-emerald-600 text-white shadow-emerald-500/25'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 active:scale-95'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Inquiry Form (slides in below action bar for low-stock items) */}
        {isLowStock && showInquiryForm && (
          <div className="border-t border-amber-200 dark:border-amber-800/60 pt-3 mt-1 space-y-2.5">
            <p className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-400 font-mono uppercase tracking-wide">
              Quantity Inquiry
            </p>

            {/* Quantity + Name row */}
            <div className="flex gap-2">
              <div className="flex flex-col gap-1 w-20 shrink-0">
                <label className="text-[9.5px] text-slate-500 dark:text-slate-400 font-mono uppercase tracking-wide">Qty</label>
                <input
                  type="number"
                  min={1}
                  value={inquiryQty}
                  onChange={e => setInquiryQty(Math.max(1, parseInt(e.target.value) || 1))}
                  onClick={e => e.preventDefault()}
                  className="h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>
              <div className="flex flex-col gap-1 flex-1">
                <label className="text-[9.5px] text-slate-500 dark:text-slate-400 font-mono uppercase tracking-wide">Name</label>
                <input
                  type="text"
                  placeholder="Your name"
                  value={inquiryName}
                  onChange={e => setInquiryName(e.target.value)}
                  onClick={e => e.preventDefault()}
                  className="h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-400 placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Note */}
            <div className="flex flex-col gap-1">
              <label className="text-[9.5px] text-slate-500 dark:text-slate-400 font-mono uppercase tracking-wide">Note <span className="normal-case font-normal">(optional)</span></label>
              <input
                type="text"
                placeholder="Any additional details…"
                value={inquiryNote}
                onChange={e => setInquiryNote(e.target.value)}
                onClick={e => e.preventDefault()}
                className="h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-400 placeholder:text-slate-400"
              />
            </div>

            {/* Submit buttons */}
            <div className="flex gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleWhatsApp}
                className="flex-1 h-9 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-xs"
              >
                <MessageCircle className="w-3 h-3" />
                Send via WhatsApp
              </button>
              <button
                type="button"
                onClick={handleEmail}
                className="flex-1 h-9 rounded-lg text-[11px] font-bold border border-blue-500 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <Mail className="w-3 h-3" />
                Send via Email
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
