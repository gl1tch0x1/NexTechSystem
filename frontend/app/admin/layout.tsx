'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { AdminNotificationCenter } from '@/components/admin/AdminNotificationCenter';
import { OnlineStaffPill } from '@/components/admin/OnlineStaffPill';
import { convertImageFileToWebP } from '@/lib/image-utils';
import {
  LayoutDashboard,
  Package,
  Store,
  Users,
  ShoppingBag,
  Tag,
  Layers,
  Award,
  Image as ImageIcon,
  Sliders,
  Megaphone,
  LogOut,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Clock,
  Server,
  BarChart3,
  Menu,
  X,
  FileText,
  KeyRound,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Settings,
  ShieldCheck,
  Camera,
  Upload,
  Globe
} from 'lucide-react';

/**
 * Validates and sanitizes image URLs to prevent DOM-based XSS (CWE-79 / js/xss-through-dom).
 * Strictly complies with CodeQL's MetacharEscapeSanitizer and UriEncodingSanitizer.
 */
function getSafeImageUrl(url: unknown, fallback: string = ''): string {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  // Explicitly block dangerous pseudo-protocols
  if (/^(javascript|vbscript|data:(?!image\/))/i.test(trimmed)) {
    return fallback;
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

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, token, logout, refreshUser, isLoading } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState('');

  // Admin Credentials Modal State
  const [credentialsModalOpen, setCredentialsModalOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newAvatar, setNewAvatar] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const avatarInputRef = React.useRef<HTMLInputElement>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingCredentials, setSavingCredentials] = useState(false);
  const [credentialsToast, setCredentialsToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const isProductEditor = role === 'PRODUCT_EDITOR';

  useEffect(() => {
    if (!isLoading) {
      if (!user || (role !== 'ADMIN' && role !== 'PRODUCT_EDITOR')) {
        // Preserve the intended destination so sign-in returns here instead of
        // dropping the administrator on an unrelated page.
        const target = pathname?.startsWith('/admin')
          ? `/login?redirect=${encodeURIComponent(pathname)}`
          : '/login';
        router.replace(target);
        return;
      }
      if (role === 'PRODUCT_EDITOR') {
        const allowed =
          pathname === '/admin/products' ||
          pathname.startsWith('/admin/products/') ||
          pathname === '/admin/categories' ||
          pathname.startsWith('/admin/categories/') ||
          pathname === '/admin/brands' ||
          pathname.startsWith('/admin/brands/') ||
          // Product Editors may open the CMS page for the Advertisement tab only
          // (the page hides every other CMS tab from them; the API enforces it too).
          pathname === '/admin/cms' ||
          pathname.startsWith('/admin/cms/');
        if (!allowed) {
          router.replace('/admin/products');
        }
      }
    }
  }, [isLoading, user, role, pathname, router]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' GST');
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [pathname]);

  const navSections = isProductEditor
    ? [
        {
          title: 'CATALOG & INVENTORY',
          items: [
            { href: '/admin/products', label: 'Hardware Products', icon: Package },
            { href: '/admin/categories', label: 'Categories Taxonomy', icon: Layers },
            { href: '/admin/brands', label: 'Brands & Vendors', icon: Award },
          ],
        },
        {
          title: 'MARKETING & CMS',
          items: [
            { href: '/admin/cms', label: 'Advertisement Pamphlet', icon: Megaphone },
          ],
        },
      ]
    : [
        {
          title: 'OVERVIEW & CORE',
          items: [
            { href: '/admin', label: 'Command Center', icon: LayoutDashboard },
            { href: '/admin/analytics', label: 'Commercial & Traffic Analytics', icon: BarChart3 },
          ],
        },
        {
          title: 'SALES & PROCUREMENT',
          items: [
            { href: '/admin/orders', label: 'Customer Sales Orders', icon: ShoppingBag },
            { href: '/admin/quotes', label: 'B2B Quotes Engine', icon: FileText },
            { href: '/admin/purchase-orders', label: 'Supplier Purchase Orders', icon: Server },
            { href: '/admin/customers', label: 'Customer Directory & Accounts', icon: Users },
            { href: '/admin/resellers', label: 'Reseller Network', icon: Store },
          ],
        },
        {
          title: 'CATALOG & INVENTORY',
          items: [
            { href: '/admin/products', label: 'Hardware Products', icon: Package },
            { href: '/admin/categories', label: 'Categories Taxonomy', icon: Layers },
            { href: '/admin/brands', label: 'Brands & Vendors', icon: Award },
          ],
        },
        {
          title: 'MARKETING & CMS',
          items: [
            { href: '/admin/coupons', label: 'Discount Coupons', icon: Tag },
            { href: '/admin/banners', label: 'Storefront Banners', icon: ImageIcon },
            { href: '/admin/announcements', label: 'Header Announcements & Timers', icon: Megaphone },
            { href: '/admin/cms', label: 'Storefront CMS & Advertisement', icon: Sliders },
          ],
        },
        {
          title: 'SYSTEM & SETTINGS',
          items: [
            { href: '/admin/admins', label: 'Admin Team & Roles', icon: ShieldCheck },
            { href: '/admin/editors', label: 'Product Editors & Staff', icon: Users },
            { href: '/admin/integrations', label: 'API Keys & Integrations', icon: KeyRound },
            { href: '/admin/website-settings', label: 'Website Settings', icon: Globe },
            { href: '/admin/settings', label: 'E-Bill Stamp & Store Settings', icon: Settings },
          ],
        },
      ];

  const handleOpenCredentialsModal = () => {
    setNewUsername(user?.username || '');
    setNewAvatar(user?.avatar || '');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setCredentialsToast(null);
    setCredentialsModalOpen(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setCredentialsToast({ type: 'error', message: 'Image must be under 5MB.' });
      return;
    }

    try {
      setAvatarUploading(true);
      const optimizedFile = await convertImageFileToWebP(file);
      const formData = new FormData();
      formData.append('file', optimizedFile);
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error?.message || 'Upload failed.');
      setNewAvatar(getSafeImageUrl(data.url));
      setCredentialsToast({ type: 'success', message: 'Profile picture uploaded! Click save to apply changes.' });
    } catch (err: any) {
      setCredentialsToast({ type: 'error', message: err.message || 'Image upload failed.' });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredentialsToast(null);

    const trimmedUsername = newUsername.trim();
    const trimmedNewPass = newPassword.trim();
    const trimmedCurrentPass = currentPassword.trim();
    const currentUsername = user?.username || '';
    const currentAvatar = user?.avatar || '';

    const isUpdatingUsername = trimmedUsername && trimmedUsername !== currentUsername;
    const isUpdatingPassword = !!trimmedNewPass;
    const isUpdatingAvatar = newAvatar !== currentAvatar;

    if (!isUpdatingUsername && !isUpdatingPassword && !isUpdatingAvatar) {
      setCredentialsToast({
        type: 'error',
        message: 'No changes detected. Update your avatar, username, or password to save changes.',
      });
      return;
    }

    if (isUpdatingUsername && trimmedUsername.length < 3) {
      setCredentialsToast({
        type: 'error',
        message: 'Username must be at least 3 characters long.',
      });
      return;
    }

    if ((isUpdatingUsername || isUpdatingPassword) && !trimmedCurrentPass) {
      setCredentialsToast({
        type: 'error',
        message: 'Current password is required to verify administrator identity before updating credentials.',
      });
      return;
    }

    if (isUpdatingPassword) {
      if (trimmedNewPass.length < 6) {
        setCredentialsToast({
          type: 'error',
          message: 'New password must be at least 6 characters long.',
        });
        return;
      }
      if (trimmedNewPass !== confirmPassword.trim()) {
        setCredentialsToast({
          type: 'error',
          message: 'New password and confirmation password do not match.',
        });
        return;
      }
    }

    try {
      setSavingCredentials(true);
      const res = await fetch('/api/admin/credentials', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          username: isUpdatingUsername ? trimmedUsername : undefined,
          currentPassword: trimmedCurrentPass || undefined,
          newPassword: isUpdatingPassword ? trimmedNewPass : undefined,
          avatar: isUpdatingAvatar ? getSafeImageUrl(newAvatar) : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setCredentialsToast({
          type: 'error',
          message: data.error?.message || 'Failed to update credentials. Please check your current password.',
        });
        return;
      }

      setCredentialsToast({
        type: 'success',
        message: 'Admin credentials updated successfully!',
      });

      if (refreshUser) {
        await refreshUser();
      }

      setTimeout(() => {
        setCredentialsModalOpen(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setCredentialsToast(null);
      }, 1400);
    } catch (err: any) {
      setCredentialsToast({
        type: 'error',
        message: err.message || 'Network error while updating credentials.',
      });
    } finally {
      setSavingCredentials(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col antialiased transition-colors duration-200 print:min-h-0 print:h-auto print:bg-white print:block">
      {/* Top Header Bar */}
      <header className="h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between sticky top-0 z-30 shrink-0 print:hidden no-print">
        <div className="flex items-center gap-2.5 sm:gap-4">
          {/* Mobile Drawer Toggle (Visible on < lg) */}
          <button
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open Navigation Menu"
            className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Logo & Enterprise Pill */}
          <Link href={isProductEditor ? "/admin/products" : "/admin"} className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center p-1 shrink-0 group-hover:scale-105 transition-transform">
              <img
                src="/images/nextech-logo.webp"
                alt="NexTech Systems Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="block">
              <div className="text-[11px] sm:text-xs font-black text-slate-900 dark:text-white tracking-wider flex items-center gap-1.5 sm:gap-2">
                <span className="truncate max-w-[140px] sm:max-w-none">NEXTECH COMMAND</span>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800 font-mono">
                  {isProductEditor ? 'PRODUCT EDITOR' : 'ENTERPRISE'}
                </span>
              </div>
              <div className="hidden xs:flex text-[10px] text-slate-500 dark:text-slate-400 font-mono items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="truncate max-w-[150px] sm:max-w-none">
                  {isProductEditor ? 'Catalog Management Desk' : 'ERP & CRM Core • Real-Time'}
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Center/Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Live Online Personnel (Admins, Product Editors & Resellers) */}
          <OnlineStaffPill />

          {/* Admin Real-Time Action & Notification Center */}
          {!isProductEditor && <AdminNotificationCenter />}

          {/* Theme Toggle Button */}
          <ThemeToggle />

          {/* Live Clock Badge */}
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-[11px] font-mono font-medium text-slate-600 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5 text-tech-blue dark:text-tech-cyan" />
            <span>{currentTime || '00:00:00 GST'}</span>
          </div>

          {/* Quick Storefront Link */}
          <Link
            href="/"
            target="_blank"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/60 transition-colors shadow-2xs"
          >
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            <span>Storefront</span>
          </Link>

          {/* Profile Pill */}
          <div
            onClick={isProductEditor ? undefined : handleOpenCredentialsModal}
            className={`flex items-center gap-2 pl-2 sm:pl-3 border-l border-slate-200 dark:border-slate-800 ${
              isProductEditor ? '' : 'cursor-pointer group'
            }`}
            title={isProductEditor ? 'Product Editor Account' : 'Click to update username & password'}
          >
            <div className={`w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white flex items-center justify-center font-bold text-xs shrink-0 transition-colors overflow-hidden ${
              !isProductEditor ? 'group-hover:bg-blue-50 dark:group-hover:bg-blue-950/40 group-hover:border-blue-400 dark:group-hover:border-blue-500' : ''
            }`}>
              {getSafeImageUrl(user?.avatar) ? (
                <img src={getSafeImageUrl(user?.avatar)} alt={user?.name || 'Admin'} className="w-full h-full object-cover" />
              ) : isProductEditor ? (
                'PE'
              ) : (
                'AD'
              )}
            </div>
            <div className="hidden xl:block text-left">
              <div className={`text-xs font-bold text-slate-900 dark:text-white truncate max-w-[120px] transition-colors ${
                !isProductEditor ? 'group-hover:text-blue-600 dark:group-hover:text-blue-400' : ''
              }`}>{user?.username || user?.name || (isProductEditor ? 'Product Editor' : 'Administrator')}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate max-w-[120px]">{isProductEditor ? 'Catalog Editor' : (user?.email || '')}</div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                logout();
              }}
              title="Sign Out"
              className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors ml-0.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Body Layout */}
      <div className="flex-1 flex overflow-hidden relative print:block print:overflow-visible print:h-auto print:static">
        {/* Desktop Sidebar (Visible on lg+) */}
        <aside
          className={`${
            collapsed ? 'w-20' : 'w-64'
          } shrink-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-r border-slate-200/80 dark:border-slate-800/80 transition-all duration-300 hidden lg:flex flex-col justify-between z-20 print:hidden no-print`}
        >
          <div className="p-3 space-y-4 overflow-y-auto custom-scrollbar">
            {navSections.map((section, idx) => (
              <div key={idx} className="space-y-1">
                {!collapsed ? (
                  <div className="px-3 pt-2 text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase font-mono">
                    {section.title}
                  </div>
                ) : (
                  <div className="h-px bg-slate-200 dark:bg-slate-800 my-2 mx-2" />
                )}
                {section.items.map(({ href, label, icon: Icon }) => {
                  const isActive = pathname === href || (href !== '/admin' && pathname.startsWith(href));
                  return (
                    <Link
                      key={href}
                      href={href}
                      title={collapsed ? label : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                        isActive
                          ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white shadow-xs font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`} />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Desktop Collapse Toggle */}
          <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 hover:bg-slate-200/80 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              {!collapsed && <span>Collapse Sidebar</span>}
            </button>
          </div>
        </aside>

        {/* Mobile / Tablet Slide-out Drawer */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            {/* Backdrop */}
            <div
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            />

            {/* Drawer Content */}
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-2xl border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between p-4 z-10 animate-in slide-in-from-left duration-200">
              <div className="space-y-6 overflow-y-auto custom-scrollbar">
                {/* Drawer Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <Link href={isProductEditor ? "/admin/products" : "/admin"} onClick={() => setMobileDrawerOpen(false)} className="flex items-center gap-2 group">
                    <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center p-1 shadow-sm group-hover:scale-105 transition-transform">
                      <img
                        src="/images/nextech-logo.webp"
                        alt="NexTech Systems Logo"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <div className="text-xs font-black text-slate-900 dark:text-white">NEXTECH COMMAND</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        {isProductEditor ? 'Catalog Management Desk' : 'Enterprise ERP & CRM'}
                      </div>
                    </div>
                  </Link>
                  <button
                    onClick={() => setMobileDrawerOpen(false)}
                    className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Nav Sections */}
                {navSections.map((section, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="px-2 pt-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase font-mono">
                      {section.title}
                    </div>
                    {section.items.map(({ href, label, icon: Icon }) => {
                      const isActive = pathname === href || (href !== '/admin' && pathname.startsWith(href));
                      return (
                        <Link
                          key={href}
                          href={href}
                          onClick={() => setMobileDrawerOpen(false)}
                          className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white shadow-xs font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                          <span>{label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Mobile Credentials Button */}
              {!isProductEditor && (
                <div className="pt-2">
                  <button
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      handleOpenCredentialsModal();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 text-tech-blue dark:text-tech-cyan" />
                    <span>Security & Credentials</span>
                  </button>
                </div>
              )}

              {/* Drawer Footer */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <Link
                  href="/"
                  target="_blank"
                  className="text-xs font-bold text-tech-blue dark:text-tech-cyan flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>View Storefront</span>
                </Link>
                <button
                  onClick={() => logout()}
                  className="text-xs font-bold text-red-500 hover:text-red-600 flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-slate-50 dark:bg-[#090D16] p-3 sm:p-5 md:p-6 lg:p-8 transition-colors duration-200 print:block print:overflow-visible print:p-0 print:m-0 print:bg-white print:h-auto print:static">
          {children}
        </main>
      </div>

      {/* Admin Credentials & Security Modal */}
      {credentialsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Admin Credentials & Access</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Update your administrator username or login password</p>
                </div>
              </div>
              <button
                onClick={() => setCredentialsModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleUpdateCredentials} className="p-4 sm:p-6 overflow-y-auto space-y-5">
              {credentialsToast && (
                <div
                  className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-semibold ${
                    credentialsToast.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300'
                  }`}
                >
                  {credentialsToast.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{credentialsToast.message}</span>
                </div>
              )}

              {/* Profile Avatar Section */}
              <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-tech-blue dark:text-tech-cyan" />
                  <span>Profile Picture / Avatar</span>
                </label>
                <div className="flex items-center gap-4">
                  <div className="relative w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center text-white font-bold text-base shrink-0 overflow-hidden border border-blue-400/30 shadow-sm">
                    {getSafeImageUrl(newAvatar) ? (
                      <img src={getSafeImageUrl(newAvatar)} alt="Avatar Preview" className="w-full h-full object-cover" />
                    ) : (
                      <span>{(user?.name || user?.username || 'AD').slice(0, 2).toUpperCase()}</span>
                    )}
                    {avatarUploading && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <Loader2 className="w-4 h-4 text-white animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <input
                      type="file"
                      ref={avatarInputRef}
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={avatarUploading}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-500 flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                      >
                        <Upload className="w-3.5 h-3.5 text-blue-500" />
                        <span>{newAvatar ? 'Change Photo' : 'Upload Photo'}</span>
                      </button>
                      {newAvatar && (
                        <button
                          type="button"
                          onClick={() => setNewAvatar('')}
                          className="text-xs text-rose-500 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Or paste image URL (https://...)"
                      value={newAvatar}
                      onChange={e => setNewAvatar(e.target.value)}
                      className="w-full px-2.5 py-1 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 1: Username */}
              <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <UserIcon className="w-3.5 h-3.5 text-tech-blue dark:text-tech-cyan" />
                    <span>Administrator Username</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-500">
                    Current: <strong className="text-slate-700 dark:text-slate-300">{user?.username || 'admin'}</strong>
                  </span>
                </div>
                <div>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Enter new username"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    Leave unchanged or enter a new unique username (min 3 chars).
                  </p>
                </div>
              </div>

              {/* Section 2: Password */}
              <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80">
                <div className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-tech-blue dark:text-tech-cyan" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Change Security Password</span>
                </div>

                {/* Current Password */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Current Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPassword ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter your current password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* New Password */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    New Password (min 6 characters)
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new strong password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm New Password */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-type new password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {newPassword && confirmPassword && (
                    <div className="mt-1 flex items-center gap-1 text-[11px]">
                      {newPassword === confirmPassword ? (
                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Passwords match
                        </span>
                      ) : (
                        <span className="text-red-500 flex items-center gap-1 font-medium">
                          <AlertCircle className="w-3.5 h-3.5" /> Passwords do not match
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCredentialsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCredentials}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 disabled:opacity-50 transition-all flex items-center gap-2 cursor-pointer"
                >
                  {savingCredentials && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{savingCredentials ? 'Saving...' : 'Save Credentials'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
