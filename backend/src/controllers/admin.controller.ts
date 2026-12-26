import crypto from 'crypto';
import path from 'path';
import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { analyticsService } from '../services/analytics.service.js';
import { productService } from '../services/product.service.js';
import { resellerService } from '../services/reseller.service.js';
import { orderService } from '../services/order.service.js';
import { notificationService } from '../services/notification.service.js';
import { walletService } from '../services/wallet.service.js';
import { userRepository } from '../repositories/user.repository.js';
import { couponRepository } from '../repositories/coupon.repository.js';
import { categoryRepository } from '../repositories/category.repository.js';
import { brandRepository } from '../repositories/brand.repository.js';
import { bannerRepository } from '../repositories/banner.repository.js';
import { settingsRepository } from '../repositories/settings.repository.js';
import { productRepository } from '../repositories/product.repository.js';
import { orderRepository } from '../repositories/order.repository.js';
import { purchaseOrderRepository } from '../repositories/purchase-order.repository.js';
import { bentoFeatureRepo } from '../repositories/content.repository.js';
import { dbStore } from '../config/db-store.js';
import { mongoDb } from '../config/mongodb.js';
import { auditService } from '../services/audit.service.js';
import { presenceService } from '../services/presence.service.js';
import { inventoryImportService } from '../services/inventory-import.service.js';
import { integrationRepository } from '../repositories/integration.repository.js';
import { integrationCheckService } from '../services/integration-check.service.js';
import { ENV } from '../config/env.js';
import {
  normalizeAdvertisement,
  validateAdvertisementPayload,
} from '../utils/advertisement.js';
import { randomUUID as uuidv4 } from 'crypto';
import { PurchaseOrder, POLineItem, StorefrontSectionConfig, BentoFeature, Address, User, Product, StoreSettings } from '../types/index.js';
import { hashPassword, verifyPassword, sanitizeUser } from './auth.controller.js';

export class AdminController {
  async getDashboard(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const metrics = await analyticsService.getAdminDashboardMetrics();
    res.json({ success: true, data: metrics });
  }

  async getAnalytics(req: AuthenticatedRequest, res: Response): Promise<void> {
    const range = (req.query.range as string) || '30d';
    const analytics = await analyticsService.getAdvancedAnalytics(range);
    res.json({ success: true, data: analytics });
  }

  async getLiveAnalytics(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const liveAnalytics = await analyticsService.getDetailedLiveAnalytics();
    res.json({ success: true, data: liveAnalytics });
  }


  // ==========================================
  // 1. PRODUCT MANAGEMENT CRUD
  // ==========================================
  async getProducts(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { status, search, page, limit, categoryId, brandId, sortBy } = req.query;
    const parsedLimit = limit ? parseInt(limit as string, 10) : 500;
    const result = await productService.getProducts({
      isAdmin: true,
      approvalStatus: status && status !== 'ALL' ? (status as any) : undefined,
      search: search as string,
      categoryId: categoryId as string,
      brandId: brandId as string,
      sortBy: sortBy as any,
      page: page ? parseInt(page as string, 10) : 1,
      limit: parsedLimit > 0 ? parsedLimit : 500,
    });
    res.json({ success: true, data: result.products, meta: result });
  }

  async getProductById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const prod = await productService.getProductById(id);
    if (!prod) {
      res.status(404).json({ success: false, error: { message: 'Product not found' } });
      return;
    }
    res.json({ success: true, data: prod });
  }

  async createProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    const sellerType = req.body?.sellerType || (req.body?.resellerId ? 'RESELLER' : 'ADMIN');
    const prod = await productService.createProduct({
      ...req.body,
      sellerType,
      approvalStatus: req.body.approvalStatus || 'APPROVED',
      isActive: req.body.isActive !== false,
    });
    await auditService.log({
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      action: 'ADMIN_PRODUCT_CREATED',
      resource: 'product',
      resourceId: prod.id,
      details: { title: prod.name, sku: prod.sku, price: prod.price },
    });
    res.status(201).json({ success: true, data: prod });
  }

  async updateProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const body = { ...req.body };
    if (body.title && !body.name) body.name = body.title;
    if (body.name && !body.title) body.title = body.name;
    const updated = await productService.updateProduct(id, body);
    if (!updated) {
      res.status(404).json({ success: false, error: { message: 'Product not found.' } });
      return;
    }
    await auditService.log({
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: req.user?.role || 'ADMIN',
      action: 'ADMIN_PRODUCT_UPDATED',
      resource: 'product',
      resourceId: id,
      details: body,
    });
    res.json({ success: true, data: updated });
  }

  async deleteProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await productService.deleteProduct(id);
    await auditService.log({
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      action: 'ADMIN_PRODUCT_DELETED',
      resource: 'product',
      resourceId: id,
    });
    res.json({ success: true, message: 'Product deleted successfully.' });
  }

  async setProductApproval(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const status = req.body.status || req.body.approvalStatus;
    const rejectionReason = req.body.rejectionReason || req.body.reason;
    if (!status) {
      res.status(400).json({ success: false, error: { message: 'Approval status is required (APPROVED, REJECTED, or PENDING_APPROVAL).' } });
      return;
    }
    const updated = await productService.setApprovalStatus(id, status, rejectionReason, req.user?.id);
    await auditService.log({
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      action: `ADMIN_PRODUCT_${status}`,
      resource: 'product',
      resourceId: id,
      details: { status, rejectionReason },
    });
    res.json({ success: true, data: updated });
  }

  async importInventory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { forceUpdate, assignPricing, defaultStock, filePath } = req.body || {};
    try {
      let sanitizedFilePath: string | undefined = undefined;
      if (filePath !== undefined && filePath !== null) {
        if (typeof filePath !== 'string' || !filePath.trim()) {
          res.status(400).json({
            success: false,
            error: { code: 'INVALID_PATH', message: 'filePath must be a non-empty string when provided.' },
          });
          return;
        }

        const rawPath = filePath.trim().replace(/\0/g, '').replace(/\n|\r/g, '');
        // Block path traversal tokens
        if (rawPath.includes('..') || rawPath.includes('/') || rawPath.includes('\\')) {
          res.status(400).json({
            success: false,
            error: { code: 'INVALID_PATH', message: 'Directory traversal sequences are prohibited in filePath.' },
          });
          return;
        }

        const baseName = path.basename(rawPath);
        const ext = path.extname(baseName).toLowerCase();
        const allowedExtensions = ['.xlsx', '.csv'];
        if (!allowedExtensions.includes(ext)) {
          res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_FILE_TYPE',
              message: `Only inventory files with extensions ${allowedExtensions.join(', ')} are permitted.`,
            },
          });
          return;
        }

        sanitizedFilePath = baseName;
      }

      const result = await inventoryImportService.importFromExcel({
        filePath: sanitizedFilePath,
        forceUpdate: Boolean(forceUpdate),
        assignPricing: assignPricing !== false,
        defaultStock: typeof defaultStock === 'number' ? defaultStock : undefined,
      });

      await auditService.log({
        userId: req.user?.id || 'admin',
        userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
        userRole: 'ADMIN',
        action: 'ADMIN_INVENTORY_IMPORTED',
        resource: 'product',
        details: {
          excelPath: result.excelPath,
          totalParsed: result.totalParsed,
          productsCreated: result.productsCreated,
          productsUpdated: result.productsUpdated,
        },
      });

      res.json({ success: true, data: result });
    } catch (err: any) {
      const safeErrorMsg = String(err?.message || 'Inventory import failed').replace(/\n|\r/g, '');
      console.error('[AdminController] Inventory import failed: %s', safeErrorMsg);
      res.status(500).json({
        success: false,
        error: { code: 'IMPORT_FAILED', message: err?.message || 'Inventory import failed' },
      });
    }
  }

  // ==========================================
  // 2. RESELLER PARTNERS CRUD
  // ==========================================
  async getResellers(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const resellers = await resellerService.getAllResellers();
    res.json({ success: true, data: resellers });
  }

  async getResellerById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const reseller = await resellerService.getResellerById(id);
    if (!reseller) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Reseller not found.' } });
      return;
    }
    const products = await productService.getProducts({ resellerId: id, limit: 100 });
    const orders = await orderService.getOrdersByReseller(id);
    res.json({
      success: true,
      data: {
        reseller,
        products: products.products,
        orders,
      },
    });
  }

  async createReseller(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const result = await resellerService.createReseller(req.body, req.user?.id || 'admin');
      await auditService.log({
        userId: req.user?.id || 'admin',
        userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
        userRole: 'ADMIN',
        action: 'ADMIN_RESELLER_PROVISIONED',
        resource: 'reseller',
        resourceId: result.reseller.id,
        details: { businessName: req.body.businessName, resellerCode: req.body.resellerCode },
      });
      res.status(201).json({ success: true, data: result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: { code: 'RESELLER_CREATION_FAILED', message: err.message } });
    }
  }

  async updateReseller(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const updated = await resellerService.updateResellerProfile(id, req.body);
    res.json({ success: true, data: updated });
  }

  async updateResellerStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const { status, notes } = req.body;
    const updated = await resellerService.updateResellerStatus(id, status, req.user?.id || 'admin', notes);
    res.json({ success: true, data: updated });
  }

  async deleteReseller(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await resellerService.updateResellerStatus(id, 'SUSPENDED', req.user?.id || 'admin');
    res.json({ success: true, message: 'Reseller account suspended successfully.' });
  }

  // ==========================================
  // 3. CUSTOMER ACCOUNTS & WALLET CONTROL
  // ==========================================
  async getCustomers(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const allUsers = await userRepository.find({ where: [{ field: 'role', operator: '==', value: 'CUSTOMER' }] });
    // Fetch wallet balances for each customer
    const customersWithWallets = await Promise.all(
      allUsers.map(async (u) => {
        const wallet = await walletService.getOrCreateWallet(u.id);
        const orders = await orderService.getOrdersByUser(u.id);
        const safeUser = sanitizeUser(u);
        return {
          ...safeUser,
          walletBalance: wallet.balance,
          orderCount: orders.length,
          totalSpent: orders.reduce((sum, o) => sum + o.total, 0),
        };
      })
    );
    res.json({ success: true, data: customersWithWallets });
  }

  async toggleCustomerStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const user = await userRepository.findById(id);
    if (!user) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Customer not found.' } });
      return;
    }
    const updated = await userRepository.update(id, { isActive: !user.isActive });
    res.json({ success: true, data: updated ? sanitizeUser(updated) : null });
  }

  async adjustCustomerWallet(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const { amount, type, reason } = req.body;

    if (type !== 'DEBIT' && type !== 'CREDIT') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_ADJUSTMENT_TYPE', message: 'Wallet adjustment type must be CREDIT or DEBIT.' },
      });
      return;
    }

    const user = await userRepository.findById(id);
    if (!user) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Customer not found.' } });
      return;
    }

    const num = parseFloat(amount);
    if (!Number.isFinite(num) || num <= 0 || num > 1000000) {
      res.status(400).json({ success: false, error: { code: 'INVALID_AMOUNT', message: 'Amount must be a positive number up to 1,000,000 AED.' } });
      return;
    }
    const cleanAmount = Math.round(num * 100) / 100;

    let result;
    if (type === 'DEBIT') {
      result = await walletService.debitWallet({
        userId: id,
        amount: cleanAmount,
        reason: reason || 'Administrative Debit Adjustment',
        referenceId: `admin_adj_${uuidv4().substring(0, 8)}`,
      });
    } else {
      result = await walletService.creditWallet({
        userId: id,
        amount: cleanAmount,
        reason: reason || 'Administrative Balance Adjustment',
        referenceId: `admin_adj_${uuidv4().substring(0, 8)}`,
        type: 'CREDIT',
      });
    }

    await auditService.log({
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      action: 'ADMIN_WALLET_ADJUSTED',
      resource: 'wallet',
      resourceId: user.id,
      details: { amount, type, reason, newBalance: result.wallet.balance },
    });

    res.json({ success: true, data: result });
  }

  // ==========================================
  // 4. ORDER MANAGEMENT
  // ==========================================
  async getOrders(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const orders = await orderService.getAllOrders();
    res.json({ success: true, data: orders });
  }

  async updateOrderStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const { status, note, items, cargoDetails, trackingNumber, carrier } = req.body;
    const updated = await orderService.updateOrderStatus(id, status, note, req.user?.id, items, cargoDetails, trackingNumber, carrier);
    await auditService.log({
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      action: 'ADMIN_ORDER_STATUS_UPDATED',
      resource: 'order',
      resourceId: id,
      details: { newStatus: status, note, itemsCount: items?.length, carrier, trackingNumber },
    });
    res.json({ success: true, data: updated });
  }

  async updateOrderCargo(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const { carrier, trackingNumber, cargoDetails, note } = req.body;
    const updated = await orderService.updateOrderCargo(id, { carrier, trackingNumber, cargoDetails, note }, req.user?.id);
    if (!updated) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Order not found' } });
      return;
    }
    res.json({ success: true, data: updated, message: 'Order cargo details updated successfully.' });
  }

  async approveOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const { note } = req.body || {};
    try {
      const updated = await orderService.approveOrder(id, 'DASHBOARD', req.user?.id, note);
      res.json({ success: true, data: updated, message: 'Order approved successfully.' });
    } catch (err: any) {
      res.status(400).json({ success: false, error: { message: err.message || 'Failed to approve order.' } });
    }
  }

  async rejectOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const { reason } = req.body || {};
    try {
      const updated = await orderService.rejectOrder(id, 'DASHBOARD', req.user?.id, reason);
      res.json({ success: true, data: updated, message: 'Order rejected successfully.' });
    } catch (err: any) {
      res.status(400).json({ success: false, error: { message: err.message || 'Failed to reject order.' } });
    }
  }

  async getNotifications(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const notifications = await notificationService.getAdminNotifications();
    res.json({ success: true, data: notifications });
  }

  async markNotificationAsRead(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await notificationService.markNotificationAsRead(id);
    res.json({ success: true, message: 'Notification marked as read.' });
  }

  async markAllNotificationsAsRead(_req: AuthenticatedRequest, res: Response): Promise<void> {
    await notificationService.markAllNotificationsAsRead();
    res.json({ success: true, message: 'All notifications marked as read.' });
  }

  async clearNotification(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await notificationService.clearNotification(id);
    res.json({ success: true, message: 'Notification cleared.' });
  }

  async clearAllNotifications(_req: AuthenticatedRequest, res: Response): Promise<void> {
    await notificationService.clearAllNotifications();
    res.json({ success: true, message: 'All notifications cleared.' });
  }

  async createOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const {
      customerId,
      customerName,
      customerEmail,
      customerPhone,
      customerType,
      companyName,
      tradeLicense,
      trn,
      contactPerson,
      contactRole,
      poNumber,
      paymentTerms,
      taxTreatment,
      partnerTier,
      items,
      shippingAddress,
      billingAddress,
      paymentMethod,
      paymentStatus,
      orderStatus,
      couponCode,
      notes,
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, error: { message: 'At least one order item is required.' } });
      return;
    }

    // Resolve customer details from database or request payload
    let userId = customerId || req.user?.id || 'admin_sales_order';
    let resolvedName = customerName || (req.user as any)?.name || (companyName || 'Direct Enterprise Client');
    let resolvedEmail = customerEmail || (req.user as any)?.email || '';
    let resolvedPhone = customerPhone || (req.user as any)?.phone || '';

    if (customerId) {
      const customer = await userRepository.findById(customerId);
      if (customer) {
        resolvedName = customerName || customer.name;
        resolvedEmail = customerEmail || customer.email;
        resolvedPhone = customerPhone || customer.phone || resolvedPhone;
      }
    }

    const defaultAddress: Address = {
      id: 'addr_admin_default',
      fullName: resolvedName,
      phone: resolvedPhone,
      addressLine1: shippingAddress?.addressLine1 || 'Sheikh Zayed Road, Business Bay Tower',
      city: shippingAddress?.city || 'Dubai',
      state: shippingAddress?.state || 'Dubai',
      country: shippingAddress?.country || 'AE',
      postalCode: shippingAddress?.postalCode || '00000',
      isDefault: false,
    };

    const order = await orderService.createOrder({
      userId,
      customerName: resolvedName,
      customerEmail: resolvedEmail,
      customerPhone: resolvedPhone,
      customerType: customerType || (companyName ? 'BUSINESS' : 'INDIVIDUAL'),
      companyName,
      tradeLicense,
      trn,
      contactPerson,
      contactRole,
      poNumber,
      paymentTerms,
      taxTreatment,
      partnerTier,
      items,
      shippingAddress: shippingAddress || defaultAddress,
      billingAddress: billingAddress || shippingAddress || defaultAddress,
      paymentMethod: paymentMethod || 'IN_STORE', // Admin defaults to in-store pickup
      couponCode,
      notes: notes || 'Admin Direct Sales Order',
      skipPaymentAvailabilityCheck: true, // Admin can use any payment method regardless of storefront availability
    });

    // If admin specified a custom payment or fulfillment status upfront, update it
    if (paymentStatus && paymentStatus !== order.paymentStatus) {
      await orderRepository.update(order.id, { paymentStatus });
      order.paymentStatus = paymentStatus;
    }
    if (orderStatus && orderStatus !== order.orderStatus) {
      await orderService.updateOrderStatus(order.id, orderStatus, 'Admin Direct Status Override', req.user?.id);
      order.orderStatus = orderStatus;
    }

    await auditService.log({
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      action: 'ADMIN_SALES_ORDER_CREATED',
      resource: 'order',
      resourceId: order.id,
      details: {
        orderNumber: order.orderNumber,
        customerName: resolvedName,
        total: order.total,
        itemCount: order.items.length,
      },
    });

    res.status(201).json({ success: true, data: order });
  }

  // ==========================================
  // 5. CATEGORIES CRUD
  // ==========================================
  async getCategories(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const categories = await categoryRepository.find();
    res.json({ success: true, data: categories });
  }

  async createCategory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Category name is required.' } });
      return;
    }
    const cleanName = name.trim();
    const slug = req.body.slug || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const cat = await categoryRepository.create({
      ...req.body,
      name: cleanName,
      slug,
      id: req.body.id || `cat_${uuidv4()}`,
      productCount: 0,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    res.status(201).json({ success: true, data: cat });
  }

  async updateCategory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const updated = await categoryRepository.update(id, req.body);
    res.json({ success: true, data: updated });
  }

  async deleteCategory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await categoryRepository.delete(id);
    res.json({ success: true, message: 'Category deleted successfully.' });
  }

  // ==========================================
  // 6. BRANDS CRUD
  // ==========================================
  async getBrands(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const brands = await brandRepository.find();
    res.json({ success: true, data: brands });
  }

  async createBrand(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Brand name is required.' } });
      return;
    }
    const cleanName = name.trim();
    const slug = req.body.slug || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const brand = await brandRepository.create({
      ...req.body,
      name: cleanName,
      slug,
      id: req.body.id || `brand_${uuidv4()}`,
      productCount: 0,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    res.status(201).json({ success: true, data: brand });
  }

  async updateBrand(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const updated = await brandRepository.update(id, req.body);
    res.json({ success: true, data: updated });
  }

  async deleteBrand(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await brandRepository.delete(id);
    res.json({ success: true, message: 'Brand deleted successfully.' });
  }

  // ==========================================
  // 7. COUPONS CRUD
  // ==========================================
  async getCoupons(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const coupons = await couponRepository.find();
    res.json({ success: true, data: coupons });
  }

  async createCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { code, discountType, discountValue } = req.body;
    if (!code || typeof code !== 'string' || !code.trim()) {
      res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Coupon code is required.' } });
      return;
    }

    const cleanCode = code.trim().toUpperCase();
    if (!['PERCENTAGE', 'FIXED'].includes(discountType || 'PERCENTAGE')) {
      res.status(400).json({ success: false, error: { code: 'INVALID_DISCOUNT_TYPE', message: 'Discount type must be PERCENTAGE or FIXED.' } });
      return;
    }
    const numericDiscount = discountValue != null ? Number(discountValue) : 10;
    if (!Number.isFinite(numericDiscount) || numericDiscount < 0 ||
      ((discountType || 'PERCENTAGE') === 'PERCENTAGE' && numericDiscount > 100)) {
      res.status(400).json({ success: false, error: { code: 'INVALID_DISCOUNT_VALUE', message: 'Discount value must be valid and between 0 and 100 for percentage coupons.' } });
      return;
    }
    if (await couponRepository.findByCode(cleanCode)) {
      res.status(409).json({ success: false, error: { code: 'COUPON_EXISTS', message: 'A coupon with this code already exists.' } });
      return;
    }
    const coupon = await couponRepository.create({
      ...req.body,
      id: `coupon_${uuidv4()}`,
      code: cleanCode,
      discountType: discountType || 'PERCENTAGE',
      discountValue: numericDiscount,
      usageCount: 0,
      isActive: req.body.isActive !== false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    res.status(201).json({ success: true, data: coupon });
  }

  async updateCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const existing = await couponRepository.findById(id);
    if (!existing) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coupon not found.' } });
      return;
    }
    const nextCode = req.body.code ? String(req.body.code).trim().toUpperCase() : existing.code;
    const nextType = req.body.discountType || existing.discountType;
    const nextValue = req.body.discountValue != null ? Number(req.body.discountValue) : existing.discountValue;
    if (!['PERCENTAGE', 'FIXED'].includes(nextType)) {
      res.status(400).json({ success: false, error: { code: 'INVALID_DISCOUNT_TYPE', message: 'Discount type must be PERCENTAGE or FIXED.' } });
      return;
    }
    if (!Number.isFinite(nextValue) || nextValue < 0 || (nextType === 'PERCENTAGE' && nextValue > 100)) {
      res.status(400).json({ success: false, error: { code: 'INVALID_DISCOUNT_VALUE', message: 'Discount value must be valid and between 0 and 100 for percentage coupons.' } });
      return;
    }
    if (nextCode !== existing.code) {
      const duplicate = await couponRepository.findByCode(nextCode);
      if (duplicate && duplicate.id !== id) {
        res.status(409).json({ success: false, error: { code: 'COUPON_EXISTS', message: 'A coupon with this code already exists.' } });
        return;
      }
    }
    const updated = await couponRepository.update(id, {
      ...req.body,
      code: nextCode,
      discountType: nextType,
      discountValue: nextValue,
    });
    res.json({ success: true, data: updated });
  }

  async deleteCoupon(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await couponRepository.delete(id);
    res.json({ success: true, message: 'Coupon deleted successfully.' });
  }

  // ==========================================
  // 8. BANNERS CRUD
  // ==========================================
  async getBanners(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const banners = await bannerRepository.find();
    res.json({ success: true, data: banners });
  }

  async createBanner(req: AuthenticatedRequest, res: Response): Promise<void> {
    const banner = await bannerRepository.create({
      ...req.body,
      id: `banner_${uuidv4()}`,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    res.status(201).json({ success: true, data: banner });
  }

  async updateBanner(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const updated = await bannerRepository.update(id, req.body);
    res.json({ success: true, data: updated });
  }

  async deleteBanner(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await bannerRepository.delete(id);
    res.json({ success: true, message: 'Banner deleted successfully.' });
  }

  // ==========================================
  // 9. SETTINGS & AUDIT LOGS
  // ==========================================
  private countWords(text: string): number {
    if (!text) return 0;
    return text.trim().split(/\s+/).filter(Boolean).length;
  }

  async getSettings(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const settings = await settingsRepository.getSettings();
    res.json({ success: true, data: settings });
  }

  async updateSettings(req: AuthenticatedRequest, res: Response): Promise<void> {
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};

    if (body.headerNotifications && Array.isArray(body.headerNotifications)) {
      for (let i = 0; i < body.headerNotifications.length; i++) {
        const item = body.headerNotifications[i] as any;
        if (item?.text && this.countWords(String(item.text)) > 25) {
          res.status(400).json({
            success: false,
            error: { message: `Notification #${i + 1} exceeds 25 words maximum limit.` }
          });
          return;
        }
      }
    }

    // Whitelist settings fields to prevent mass assignment of unexpected keys.
    const allowedKeys = new Set([
      'storeName', 'supportEmail', 'supportPhone', 'whatsappNumber', 'inquiryEmail',
      'defaultCurrency', 'currencySymbol', 'taxRate', 'standardShippingFee', 'freeShippingThreshold',
      'address', 'taxRegistrationNumber', 'announcementText', 'isAnnouncementActive',
      'headerNotifications', 'notificationRotationSeconds', 'isLandingDiscountBannerActive',
      'featuredLandingCouponCode', 'logoUrl', 'storefrontSections', 'socialLinks',
      'siteTagline', 'seoTitle', 'seoDescription', 'maintenanceMode',
      'footerDescription', 'invoiceStampUrl', 'invoiceSignatureUrl',
      'signatoryName', 'signatoryTitle', 'showStampOnEBill', 'showSignatureOnEBill',
      'invoiceTermsAndConditions', 'paymentMethodSettings',
    ]);

    const updates: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body)) {
      if (allowedKeys.has(key)) {
        updates[key] = value;
      }
    }

    // Normalize payment method settings if present.
    if (updates.paymentMethodSettings && typeof updates.paymentMethodSettings === 'object') {
      const pm = updates.paymentMethodSettings as Record<string, unknown>;
      updates.paymentMethodSettings = {
        CREDIT_CARD: Boolean(pm.CREDIT_CARD),
        TABBY: Boolean(pm.TABBY),
        TAMARA: Boolean(pm.TAMARA),
        BANK_TRANSFER: Boolean(pm.BANK_TRANSFER),
        COD: Boolean(pm.COD),
        IN_STORE: Boolean(pm.IN_STORE),
      };
    }

    const updated = await settingsRepository.updateSettings(updates as any);
    res.json({ success: true, data: updated });
  }

  async getAnnouncements(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const settings = await settingsRepository.getSettings();
    res.json({
      success: true,
      data: {
        isAnnouncementActive: settings.isAnnouncementActive ?? true,
        notificationRotationSeconds: settings.notificationRotationSeconds || 5,
        headerNotifications: settings.headerNotifications || [],
      },
    });
  }

  async updateAnnouncements(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { isAnnouncementActive, notificationRotationSeconds, headerNotifications } = req.body;

    if (headerNotifications !== undefined) {
      if (!Array.isArray(headerNotifications)) {
        res.status(400).json({ success: false, error: { message: 'headerNotifications must be an array.' } });
        return;
      }

      for (let i = 0; i < headerNotifications.length; i++) {
        const item = headerNotifications[i];
        if (!item.text || typeof item.text !== 'string' || item.text.trim().length === 0) {
          res.status(400).json({ success: false, error: { message: `Notification #${i + 1} message text is required.` } });
          return;
        }
        const words = this.countWords(item.text);
        if (words > 25) {
          res.status(400).json({
            success: false,
            error: {
              message: `Notification #${i + 1} exceeds 25 words maximum limit (${words} words found). Please shorten to 20-25 words or fewer.`,
            },
          });
          return;
        }
        if (!item.id) {
          item.id = `notif_${uuidv4()}`;
        }
        if (!item.createdAt) {
          item.createdAt = new Date().toISOString();
        }
        item.updatedAt = new Date().toISOString();
      }
    }

    const updates: Partial<StoreSettings> = {};
    if (isAnnouncementActive !== undefined) updates.isAnnouncementActive = Boolean(isAnnouncementActive);
    if (notificationRotationSeconds !== undefined) {
      updates.notificationRotationSeconds = Math.max(2, Math.min(60, Number(notificationRotationSeconds) || 5));
    }
    if (headerNotifications !== undefined) {
      updates.headerNotifications = headerNotifications;
      if (headerNotifications.length > 0) {
        updates.announcementText = headerNotifications[0].text;
      }
    }

    const updated = await settingsRepository.updateSettings(updates);

    await auditService.log({
      action: 'UPDATE',
      resource: 'HEADER_ANNOUNCEMENTS',
      resourceId: 'global_settings',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: {
        isAnnouncementActive: updated.isAnnouncementActive,
        totalNotifications: updated.headerNotifications?.length || 0,
      },
    });

    res.json({
      success: true,
      data: {
        isAnnouncementActive: updated.isAnnouncementActive,
        notificationRotationSeconds: updated.notificationRotationSeconds,
        headerNotifications: updated.headerNotifications,
      },
      message: 'Announcement notifications updated successfully.',
    });
  }

  async getAuditLogs(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const logs = await auditService.getRecentLogs(150);
    res.json({ success: true, data: logs });
  }

  async getAdminProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    let adminUser = req.user?.id ? await userRepository.findById(req.user.id) : null;
    if (!adminUser && req.user?.email) {
      adminUser = await userRepository.findByEmail(req.user.email);
    }
    if (!adminUser) {
      const allUsers = await userRepository.find();
      adminUser = allUsers.find((u: User) => u.role === 'ADMIN') || null;
    }
    res.json({
      success: true,
      data: {
        id: adminUser?.id || req.user?.id || 'admin',
        email: adminUser?.email || req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
        username: adminUser?.username || 'admin',
        name: adminUser ? adminUser.name : 'System Administrator',
        role: adminUser?.role || 'ADMIN',
      },
    });
  }

  async updateAdminCredentials(req: AuthenticatedRequest, res: Response): Promise<void> {
    const adminId = req.user?.id;
    if (!adminId) {
      res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Not authenticated.' } });
      return;
    }

    const { username, currentPassword, newPassword, avatar, name } = req.body;

    if (!username && !newPassword && avatar === undefined && !name) {
      res.status(400).json({
        success: false,
        error: { code: 'BAD_REQUEST', message: 'Please provide either a new username, password, name, or profile avatar to update.' },
      });
      return;
    }

    // Find admin user
    let adminUser = await userRepository.findById(adminId);
    if (!adminUser && req.user?.email) {
      adminUser = await userRepository.findByEmail(req.user.email);
    }
    if (!adminUser) {
      const allUsers = await userRepository.find();
      adminUser = allUsers.find((u: User) => u.role === 'ADMIN') || null;
    }

    if (!adminUser) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Admin user record not found.' } });
      return;
    }

    // Defense against CWE-807 & CWE-290 (CodeQL js/user-controlled-bypass):
    // Unconditionally require current password verification if modifying sensitive credentials (username or password)
    if (username || newPassword) {
      if (!currentPassword || typeof currentPassword !== 'string' || !currentPassword.trim()) {
        res.status(400).json({
          success: false,
          error: { code: 'BAD_REQUEST', message: 'Current administrator password is required to verify identity before modifying credentials.' },
        });
        return;
      }

      // Unconditionally verify current password against cryptographically stored hash
      const rawCurrent = String(currentPassword).trim();
      if (!adminUser.passwordHash || !verifyPassword(rawCurrent, adminUser.passwordHash)) {
        res.status(403).json({
          success: false,
          error: { code: 'INVALID_CREDENTIALS', message: 'Current password verification failed. Access denied.' },
        });
        return;
      }
    }

    // If changing password, validate new password complexity
    if (newPassword) {
      const strNew = String(newPassword).trim();
      if (strNew.length < 6) {
        res.status(400).json({
          success: false,
          error: { code: 'WEAK_PASSWORD', message: 'New password must be at least 6 characters long.' },
        });
        return;
      }
    }

    const updates: Partial<User> = {
      updatedAt: new Date().toISOString(),
    };

    // If updating username
    if (username) {
      const cleanUsername = String(username).trim();
      if (cleanUsername.length < 3) {
        res.status(400).json({
          success: false,
          error: { code: 'INVALID_USERNAME', message: 'Username must be at least 3 characters long.' },
        });
        return;
      }

      const existingUser = await userRepository.findByUsername(cleanUsername);
      if (existingUser && existingUser.id !== adminUser.id) {
        res.status(409).json({
          success: false,
          error: { code: 'USERNAME_TAKEN', message: 'This username is already taken by another account.' },
        });
        return;
      }
      updates.username = cleanUsername;
    }

    // If updating password
    if (newPassword) {
      updates.passwordHash = hashPassword(String(newPassword).trim());
      updates.passwordChangedAt = new Date().toISOString();
    }

    // If updating avatar profile image
    if (avatar !== undefined) {
      const trimmed = String(avatar).trim();
      if (
        trimmed.startsWith('https://') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('/api/upload/') ||
        trimmed.startsWith('data:image/') ||
        trimmed === ''
      ) {
        updates.avatar = trimmed.slice(0, 2048);
      }
    }

    // If updating name
    if (name) {
      updates.name = String(name).trim().slice(0, 100);
    }

    const updated = await userRepository.update(adminUser.id, updates);

    await auditService.log({
      userId: adminUser.id,
      userEmail: adminUser.email,
      userRole: 'ADMIN',
      action: 'UPDATE',
      resource: 'ADMIN_CREDENTIALS',
      resourceId: adminUser.id,
      details: {
        usernameChanged: !!username,
        passwordChanged: !!newPassword,
        newUsername: updates.username || adminUser.username,
      },
    });

    res.json({
      success: true,
      message: 'Admin credentials updated successfully.',
      data: updated ? sanitizeUser(updated as User) : null,
    });
  }

  // ==========================================
  // 10. DATABASE BACKUP & DISASTER RECOVERY
  // ==========================================
  async createBackup(req: AuthenticatedRequest, res: Response): Promise<void> {
    const snapshot = dbStore.exportAll();
    await auditService.log({
      action: 'CREATE',
      resource: 'DATABASE_BACKUP',
      resourceId: snapshot.id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: {
        filename: snapshot.filename,
        collectionCount: snapshot.collectionCount,
        totalRecords: snapshot.totalRecords,
        sizeBytes: snapshot.sizeBytes,
      },
    });
    res.json({ success: true, data: snapshot });
  }

  async restoreBackup(req: AuthenticatedRequest, res: Response): Promise<void> {
    const snapshotData = req.body;
    if (!snapshotData) {
      res.status(400).json({ success: false, error: { message: 'Snapshot payload is required for restoration.' } });
      return;
    }
    const result = await dbStore.importAll(snapshotData);
    await auditService.log({
      action: 'UPDATE',
      resource: 'DATABASE_RESTORE',
      resourceId: snapshotData.id || 'snapshot_import',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: {
        restoredCollections: result.restoredCollections,
        totalRecords: result.totalRecords,
      },
    });
    res.json({ success: true, message: 'Database restored successfully from snapshot.', data: result });
  }

  // ==========================================
  // 11. PURCHASE ORDERS & AUTOMATED RESTOCK
  // ==========================================
  async getPurchaseOrders(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const orders = await purchaseOrderRepository.findRecent(100);
    res.json({ success: true, data: orders });
  }

  async getPurchaseOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = String(req.params.id);
    const order = await purchaseOrderRepository.findById(id) || await purchaseOrderRepository.findByPoNumber(id);
    if (!order) { res.status(404).json({ success: false, error: { message: 'Purchase order not found.' } }); return; }
    res.json({ success: true, data: order });
  }
  
  async deletePurchaseOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const order = await purchaseOrderRepository.findById(String(req.params.id));
    if (!order) { res.status(404).json({ success: false, error: { message: 'Purchase order not found.' } }); return; }
    if (order.status !== 'DRAFT' && order.status !== 'CANCELLED') {
      res.status(409).json({ success: false, error: { message: 'Only draft or cancelled purchase orders can be deleted.' } }); return;
    }
    await purchaseOrderRepository.delete(order.id);
    await auditService.log({
      action: 'DELETE', resource: 'PURCHASE_ORDER', resourceId: order.id,
      userId: req.user!.id, userEmail: req.user!.email, userRole: 'ADMIN', details: { poNumber: order.poNumber }
    });
    res.json({ success: true, message: 'Purchase order deleted.' });
  }

  async createPurchaseOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    const body = req.body || {};
    const status = body.status || 'ISSUED';
    if (!['DRAFT', 'ISSUED'].includes(status)) {
      res.status(400).json({ success: false, error: { message: 'New purchase orders must start as DRAFT or ISSUED.' } });
      return;
    }
    const poNumber = body.poNumber || `PO-${new Date().getFullYear()}-${crypto.randomInt(1000, 10000)}`;
    const calculatedUnits = body.units || body.totalUnits || (body.items ? body.items.reduce((s: number, i: any) => s + (i.orderedQuantity || i.quantity || 0), 0) : 0);
    const calculatedCost = body.totalCost || body.estimatedCost || body.totalEstimatedCost || 0;
    const normalizedItems = Array.isArray(body.items)
      ? body.items.map((item: any) => ({
          ...item,
          orderedQuantity: Number(item.orderedQuantity ?? item.quantity ?? 0),
          receivedQuantity: item.receivedQuantity === undefined ? 0 : Number(item.receivedQuantity),
          unitCost: Number(item.unitCost ?? item.costPrice ?? body.unitCost ?? 0),
        }))
      : [];
    const newPO: PurchaseOrder = {
      id: body.id || `po_${Date.now()}`,
      poNumber,
      status,
      supplierName: String(body.supplierName || '').trim(),
      supplierDetails: body.supplierDetails,
      buyerDetails: body.buyerDetails,
      destinationLocation: body.targetHub || body.destinationLocation || '',
      targetWarehouse: body.targetWarehouse || body.targetHub || '',
      paymentTerms: body.paymentTerms || '',
      deliveryTerms: body.deliveryTerms || '',
      freightCarrier: body.freightCarrier || '',
      expectedDeliveryDate: body.expectedDeliveryDate || '',
      items: normalizedItems,
      totalUnits: calculatedUnits,
      totalCost: calculatedCost,
      totalEstimatedCost: calculatedCost,
      currency: body.currency || 'AED',
      notes: body.notes || 'Enterprise Restock Requisition Order.',
      createdAt: body.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const created = await purchaseOrderRepository.create(newPO);

    await auditService.log({
      action: 'ADMIN_PO_CREATED',
      resource: 'purchase_orders',
      resourceId: created.id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: { poNumber: created.poNumber, totalCost: created.totalCost },
    });

    res.status(201).json({ success: true, message: 'Purchase order issued and stored in enterprise database.', data: created });
  }

  async generateLowStockPO(req: AuthenticatedRequest, res: Response): Promise<void> {
    const allProducts = await productRepository.find();
    // Filter products whose current stock is at or below their lowStockThreshold
    const lowStockItems = allProducts.filter(p => {
      const threshold = p.lowStockThreshold || 5;
      return p.stock <= threshold;
    });

    if (lowStockItems.length === 0) {
      res.json({
        success: true,
        message: 'All inventory levels are optimal. No products currently require restock.',
        data: null,
      });
      return;
    }

    const items: POLineItem[] = lowStockItems.map(p => {
      const threshold = p.lowStockThreshold || 5;
      const suggestedQty = Math.max(15, threshold * 3 - p.stock);
      const cost = p.costPrice || Math.round(p.price * 0.75);
      return {
        productId: p.id,
        sku: p.sku,
        title: p.name,
        categoryName: p.categoryName,
        brandName: p.brandName,
        currentStock: p.stock,
        lowStockThreshold: threshold,
        suggestedReorderQuantity: suggestedQty,
        orderedQuantity: suggestedQty,
        unitCost: cost,
        totalCost: cost * suggestedQty,
        supplierName: p.sellerType === 'RESELLER' && p.resellerName ? p.resellerName : `${p.brandName || 'Direct'} Authorized Distributor`,
      };
    });

    const totalUnits = items.reduce((sum, item) => sum + item.orderedQuantity, 0);
    const totalEstimatedCost = items.reduce((sum, item) => sum + item.totalCost, 0);
    const poNumber = `PO-${new Date().getFullYear()}-${crypto.randomInt(1000, 10000)}`;

    const newPO: PurchaseOrder = {
      id: `po_${Date.now()}`,
      poNumber,
      status: 'DRAFT',
      items,
      totalUnits,
      totalEstimatedCost,
      currency: 'AED',
      targetWarehouse: req.body?.targetWarehouse || 'loc_dxb_main',
      supplierName: req.body?.supplierName || 'GCC Master Hardware Consortium',
      notes: req.body?.notes || 'Automated low-stock threshold trigger restock batch.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const created = await purchaseOrderRepository.create(newPO);

    await auditService.log({
      action: 'CREATE',
      resource: 'PURCHASE_ORDER',
      resourceId: created.id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: {
        poNumber: created.poNumber,
        itemCount: items.length,
        totalUnits,
        totalEstimatedCost,
      },
    });

    res.json({ success: true, data: created });
  }

  async updatePOStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    await dbStore.runTransaction(async () => {
      const id = req.params.id as string;
      const { status, receivedNotes, items: receivedItems } = req.body;

      let existing = await purchaseOrderRepository.findById(id);
      if (!existing) {
        existing = await purchaseOrderRepository.findByPoNumber(id);
      }
      if (!existing) {
        res.status(404).json({ success: false, error: { message: 'Purchase order not found.' } });
        return;
      }
      if (!['DRAFT', 'ISSUED', 'RECEIVED', 'CANCELLED'].includes(status)) {
        res.status(400).json({ success: false, error: { message: 'Invalid purchase order status.' } });
        return;
      }
      const allowedTransitions: Record<string, string[]> = {
        DRAFT: ['DRAFT', 'ISSUED', 'CANCELLED'],
        ISSUED: ['ISSUED', 'RECEIVED', 'CANCELLED'],
        RECEIVED: ['RECEIVED'],
        CANCELLED: ['CANCELLED'],
      };
      if (!allowedTransitions[existing.status]?.includes(status)) {
        res.status(409).json({
          success: false,
          error: { message: `Cannot change purchase order status from ${existing.status} to ${status}.` },
        });
        return;
      }
      if (existing.receivedAt && status !== 'RECEIVED') {
        res.status(409).json({ success: false, error: { message: 'Received inventory must be reconciled before changing this purchase order.' } });
        return;
      }
      const itemsToValidate = receivedItems || existing.items;
      if (!Array.isArray(itemsToValidate) || itemsToValidate.some((item: any) => {
        const quantity = item.receivedQuantity ?? item.orderedQuantity ?? item.quantity ?? 0;
        const orderedQuantity = item.orderedQuantity ?? item.quantity;
        return typeof item.productId !== 'string' || !item.productId.trim() ||
          !Number.isInteger(quantity) || quantity < 0 ||
          (orderedQuantity !== undefined && (!Number.isInteger(Number(orderedQuantity)) || Number(quantity) > Number(orderedQuantity))) ||
          !Number.isFinite(Number(item.unitCost)) || Number(item.unitCost) < 0;
      })) {
        res.status(400).json({ success: false, error: { message: 'Received items require non-negative integer quantities and valid unit costs.' } });
        return;
      }

      const updates: Partial<PurchaseOrder> = {
        status,
        updatedAt: new Date().toISOString(),
      };

      if (receivedNotes) {
        updates.notes = receivedNotes;
      }

      if (receivedItems && Array.isArray(receivedItems) && receivedItems.length > 0) {
        updates.items = receivedItems;
      }

      if (status === 'ISSUED' && !existing.issuedAt) {
        updates.issuedAt = new Date().toISOString();
      }

      if (status === 'RECEIVED' && !existing.receivedAt) {
        updates.receivedAt = new Date().toISOString();
        const activeItems = (receivedItems && receivedItems.length > 0) ? receivedItems : existing.items;
        const originalProducts = new Map<string, Product>();
        const nextValues = new Map<string, { stock: number; costPrice: number }>();

        for (const item of activeItems) {
          let product = originalProducts.get(item.productId);
          if (!product) {
            product = await productRepository.findById(item.productId) || undefined;
            if (!product) {
              res.status(409).json({
                success: false,
                error: { code: 'PRODUCT_NOT_FOUND', message: `Cannot receive purchase order: product ${item.productId} was not found.` },
              });
              return;
            }
            originalProducts.set(item.productId, product);
          }

          const current = nextValues.get(item.productId) || {
            stock: Math.max(0, product.stock || 0),
            costPrice: product.costPrice ?? Math.round(product.price * 0.75),
          };
          const incomingQty = item.receivedQuantity !== undefined
            ? item.receivedQuantity
            : (item.orderedQuantity || item.quantity || 0);
          const incomingCost = Number(item.unitCost);
          const newStock = current.stock + incomingQty;
          const newCostPrice = newStock > 0
            ? Math.round(((current.stock * current.costPrice) + (incomingQty * incomingCost)) / newStock)
            : incomingCost;

          nextValues.set(item.productId, { stock: newStock, costPrice: newCostPrice });
        }

        const appliedProducts: Array<{ id: string; stock: number; costPrice: number | undefined }> = [];
        let updated: PurchaseOrder | null = null;
        try {
          for (const [productId, next] of nextValues) {
            const original = originalProducts.get(productId)!;
            const product = await productRepository.update(productId, next);
            if (!product) {
              throw new Error(`Product ${productId} disappeared while receiving purchase order ${existing.poNumber}.`);
            }
            appliedProducts.push({
              id: productId,
              stock: original.stock,
              costPrice: original.costPrice,
            });
          }

          updated = await purchaseOrderRepository.update(existing.id, updates);
          if (!updated) {
            throw new Error(`Purchase order ${existing.poNumber} could not be updated after inventory receipt.`);
          }
        } catch (error) {
          const rollbackErrors: string[] = [];
          for (const applied of appliedProducts.reverse()) {
            try {
              const restored = await productRepository.update(applied.id, {
                stock: applied.stock,
                costPrice: applied.costPrice,
              });
              if (!restored) {
                rollbackErrors.push(`${applied.id}: product no longer exists`);
              }
            } catch (rollbackError) {
              rollbackErrors.push(`${applied.id}: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`);
            }
          }
          if (rollbackErrors.length > 0) {
            throw new Error(
              `Purchase order receipt failed (${error instanceof Error ? error.message : String(error)}); inventory rollback also failed: ${rollbackErrors.join('; ')}`
            );
          }
          throw error;
        }

        res.json({ success: true, data: updated });
        return;
      }

      const updated = await purchaseOrderRepository.update(existing.id, updates);
      if (!updated) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Purchase order not found.' } });
        return;
      }
      res.json({ success: true, data: updated });
    });
  }

  // ==========================================
  // 12. STOREFRONT CMS LAYOUT ARRANGER
  // ==========================================
  async getCmsLayout(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const settings: any = await settingsRepository.getSettings();
    const defaultSections: StorefrontSectionConfig[] = [
      { 
        id: 'hero', 
        title: 'Main Hero & Visual Showcase', 
        description: 'Enterprise hardware computing headline & direct CTAs', 
        isVisible: true, 
        order: 1 
      },
      { 
        id: 'voucher_banner', 
        title: 'Landing Promotional Discount Banner', 
        description: 'Interactive discount code & margin deduction promo', 
        isVisible: settings?.isLandingDiscountBannerActive !== false, 
        order: 2 
      },
      { 
        id: 'enterprise_bento', 
        title: 'Enterprise Solutions Grid (Bento)', 
        description: 'Workstation deployment, AI clusters, and rack units', 
        isVisible: true, 
        order: 3 
      },
      { 
        id: 'catalog_matrix', 
        title: 'Hardware Catalog & Live Filters', 
        description: 'Featured component matrix with multi-attribute filtering', 
        isVisible: true, 
        order: 4 
      },
      { 
        id: 'benchmarks', 
        title: 'Hardware Benchmark & Performance Ratings', 
        description: 'Cinebench, compute ratings & benchmark metrics', 
        isVisible: true, 
        order: 5 
      },
      { 
        id: 'partner_stores', 
        title: 'Authorized GCC Partner Reseller Network', 
        description: 'ComNet, Al-Falasi, and licensed partner store highlights', 
        isVisible: true, 
        order: 6 
      },
      { 
        id: 'testimonials', 
        title: 'Enterprise Client Testimonials', 
        description: 'Verified procurement testimonials from IT leaders', 
        isVisible: true, 
        order: 7 
      },
    ];

    const sections = settings?.storefrontSections && Array.isArray(settings.storefrontSections) && settings.storefrontSections.length > 0
      ? settings.storefrontSections
      : defaultSections;

    res.json({ success: true, data: sections });
  }

  async updateCmsLayout(req: AuthenticatedRequest, res: Response): Promise<void> {
    const sections: StorefrontSectionConfig[] = req.body.sections;
    if (!Array.isArray(sections)) {
      res.status(400).json({ success: false, error: { message: 'Sections array is required.' } });
      return;
    }

    const voucherSec = sections.find(s => s.id === 'voucher_banner' || s.id === 'deals_banner');
    const isBannerActive = voucherSec ? (voucherSec.isVisible !== false && voucherSec.enabled !== false) : true;

    const updated = await settingsRepository.updateSettings({
      storefrontSections: sections,
      isLandingDiscountBannerActive: isBannerActive,
    } as any);

    await auditService.log({
      action: 'UPDATE',
      resource: 'STOREFRONT_CMS',
      resourceId: 'global_settings',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: {
        totalSections: sections.length,
        visibleCount: sections.filter(s => s.isVisible).length,
      },
    });

    res.json({ success: true, data: updated });
  }

  // ==========================================
  // 13. BENTO TRUST FEATURES ("Why Tech Teams Trust NexTech")
  // ==========================================
  async getBentoFeatures(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const features = await bentoFeatureRepo.find({ orderBy: { field: 'order', direction: 'asc' } });
    res.json({ success: true, data: features });
  }

  async createBentoFeature(req: AuthenticatedRequest, res: Response): Promise<void> {
    const data = req.body;
    const newFeature: BentoFeature = {
      id: data.id || `feat_${Date.now()}`,
      title: data.title || 'Enterprise Guarantee',
      subtitle: data.subtitle || 'Verified Standard',
      description: data.description || '',
      tag: data.tag || 'PROCUREMENT',
      iconName: data.iconName || 'shield',
      gridSpan: Number(data.gridSpan) || 5,
      statusBadge: data.statusBadge || 'Active',
      stats: data.stats || [],
      order: Number(data.order) || 1,
      isActive: data.isActive !== false,
    };

    const created = await bentoFeatureRepo.create(newFeature);
    await auditService.log({
      action: 'CREATE',
      resource: 'BENTO_FEATURE',
      resourceId: created.id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: { title: created.title },
    });
    res.json({ success: true, data: created });
  }

  async updateBentoFeature(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const updates = req.body;
    const updated = await bentoFeatureRepo.update(id, updates);
    if (!updated) {
      res.status(404).json({ success: false, error: { message: 'Feature not found.' } });
      return;
    }
    await auditService.log({
      action: 'UPDATE',
      resource: 'BENTO_FEATURE',
      resourceId: id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: { title: updated.title },
    });
    res.json({ success: true, data: updated });
  }

  async deleteBentoFeature(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    await bentoFeatureRepo.delete(id);
    await auditService.log({
      action: 'DELETE',
      resource: 'BENTO_FEATURE',
      resourceId: id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: 'ADMIN',
      details: { featureId: id },
    });
    res.json({ success: true, message: 'Feature deleted successfully.' });
  }

  // ==========================================
  // 14b. ADVERTISEMENT PAMPHLET POPUP (ADMIN & PRODUCT_EDITOR only, enforced in routes)
  // ==========================================
  async getAdvertisements(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const advertisements = await bannerRepository.findAdvertisements();
    res.json({ success: true, data: advertisements.map((b) => normalizeAdvertisement(b)) });
  }

  async createAdvertisement(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { data, error } = validateAdvertisementPayload(req.body || {});
    if (error || !data) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: error || 'Invalid advertisement data.' } });
      return;
    }
    const now = new Date().toISOString();
    const created = await bannerRepository.create({
      ...(data as any),
      id: `advertisement_${uuidv4()}`,
      position: 'POPUP',
      createdAt: now,
      updatedAt: now,
    });
    await auditService.log({
      action: 'CREATE',
      resource: 'ADVERTISEMENT_POPUP',
      resourceId: created.id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: req.user?.role || 'ADMIN',
      details: { title: created.title, isActive: created.isActive },
    });
    res.status(201).json({ success: true, data: normalizeAdvertisement(created) });
  }

  async updateAdvertisement(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const existing = await bannerRepository.findById(id);
    if (!existing || (existing as any).position !== 'POPUP') {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Advertisement not found.' } });
      return;
    }
    const { data, error } = validateAdvertisementPayload(req.body || {}, { partial: true });
    if (error || !data) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: error || 'Invalid advertisement data.' } });
      return;
    }
    const updated = await bannerRepository.update(id, {
      ...data,
      position: 'POPUP',
      updatedAt: new Date().toISOString(),
    } as any);
    if (!updated) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Advertisement not found.' } });
      return;
    }
    await auditService.log({
      action: 'UPDATE',
      resource: 'ADVERTISEMENT_POPUP',
      resourceId: id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: req.user?.role || 'ADMIN',
      details: { title: updated.title, isActive: updated.isActive },
    });
    res.json({ success: true, data: normalizeAdvertisement(updated) });
  }

  async deleteAdvertisement(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const existing = await bannerRepository.findById(id);
    if (!existing || (existing as any).position !== 'POPUP') {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Advertisement not found.' } });
      return;
    }
    await bannerRepository.delete(id);
    await auditService.log({
      action: 'DELETE',
      resource: 'ADVERTISEMENT_POPUP',
      resourceId: id,
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
      userRole: req.user?.role || 'ADMIN',
      details: { title: (existing as any).title },
    });
    res.json({ success: true, message: 'Advertisement deleted successfully.' });
  }

  // ==========================================
  // 15. DATABASE & MONGODB CLOUD REPLICATION
  // ==========================================
  async getDatabaseStatus(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const mongoStatus = await mongoDb.getStatus();
    const storageStats = dbStore.getStorageStats();
    res.json({
      success: true,
      data: {
        mongo: mongoStatus,
        storage: storageStats,
        engine: mongoStatus.connected ? 'MongoDB Atlas Enterprise ReplicaSet' : 'Local Enterprise Fault-Tolerant Store',
        fallbackActive: !mongoStatus.connected,
      }
    });
  }

  async syncToMongo(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const result = await dbStore.syncAllToMongo();
      await auditService.log({
        action: 'UPDATE',
        resource: 'DATABASE',
        userId: req.user?.id || 'admin',
        userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
        userRole: 'ADMIN',
        details: { action: 'SYNC_TO_MONGO', result },
      });
      res.json({
        success: true,
        message: `Successfully synchronized ${result.collectionsSynced} collections (${result.totalRecords} records) to MongoDB Atlas.`,
        data: result,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { message: err?.message || 'Sync to MongoDB failed' } });
    }
  }

  async syncProductsToMongo(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const result = await dbStore.syncCollectionToMongo('products');
      await auditService.log({
        action: 'UPDATE',
        resource: 'PRODUCT_CATALOG',
        userId: req.user?.id || 'admin',
        userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
        userRole: 'ADMIN',
        details: { action: 'SYNC_PRODUCTS_TO_MONGO', result },
      });
      res.json({
        success: true,
        message: `Successfully synchronized ${result.records} product records to MongoDB Atlas.`,
        data: result,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { message: err?.message || 'Product catalog sync failed' } });
    }
  }

  async syncFromMongo(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const result = await dbStore.syncAllFromMongo();
      await auditService.log({
        action: 'UPDATE',
        resource: 'DATABASE',
        userId: req.user?.id || 'admin',
        userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL,
        userRole: 'ADMIN',
        details: { action: 'SYNC_FROM_MONGO', result },
      });
      res.json({
        success: true,
        message: `Successfully restored ${result.collectionsSynced} collections (${result.totalRecords} records) from MongoDB Atlas.`,
        data: result,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { message: err?.message || 'Sync from MongoDB failed' } });
    }
  }

  // ==========================================
  // 16. PRODUCT EDITORS (STAFF MANAGEMENT)
  // ==========================================
  async getProductEditors(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const editors = await userRepository.find({ where: [{ field: 'role', operator: '==', value: 'PRODUCT_EDITOR' }] });
    const safeEditors = editors.map(e => sanitizeUser(e));
    res.json({ success: true, data: safeEditors });
  }

  async createProductEditor(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { name, email, username, password, phone } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ success: false, error: { message: 'Name, email, and password are required.' } });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name).trim();
    const cleanUsername = (username ? String(username).trim().toLowerCase() : cleanEmail.split('@')[0])
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 30);

    // CodeQL (CWE-1333): Non-backtracking RFC 5322 / HTML5 standard email regex with explicit length bounds to prevent Polynomial ReDoS
    const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

    if (!cleanName || cleanEmail.length > 254 || !EMAIL_REGEX.test(cleanEmail) || !cleanUsername || typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ success: false, error: { message: 'Provide a name, valid email, username, and password of at least 8 characters.' } });
      return;
    }

    const existingEmail = await userRepository.findByEmail(cleanEmail);
    if (existingEmail) {
      res.status(400).json({ success: false, error: { message: 'An account with this email already exists.' } });
      return;
    }

    if (await userRepository.findByUsername(cleanUsername)) {
      res.status(409).json({ success: false, error: { message: 'An account with this username already exists.' } });
      return;
    }

    const passwordHash = hashPassword(String(password));
    const newEditor: User = {
      id: `user_editor_${uuidv4().substring(0, 8)}`,
      name: cleanName,
      email: cleanEmail,
      username: cleanUsername,
      role: 'PRODUCT_EDITOR',
      phone: phone ? String(phone).trim() : '',
      addresses: [],
      passwordHash,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await userRepository.create(newEditor);

    await auditService.log({
      action: 'CREATE',
      resource: 'PRODUCT_EDITOR',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL || 'admin',
      userRole: 'ADMIN',
      details: { editorId: newEditor.id, editorEmail: newEditor.email, editorName: newEditor.name },
    });

    res.status(201).json({ success: true, data: sanitizeUser(newEditor), message: 'Product Editor created successfully.' });
  }

  async toggleProductEditorStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const user = await userRepository.findById(id);
    if (!user || user.role !== 'PRODUCT_EDITOR') {
      res.status(404).json({ success: false, error: { message: 'Product Editor not found.' } });
      return;
    }

    const updated = await userRepository.update(id, {
      isActive: !user.isActive,
      updatedAt: new Date().toISOString(),
    });

    await auditService.log({
      action: 'UPDATE',
      resource: 'PRODUCT_EDITOR',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL || 'admin',
      userRole: 'ADMIN',
      details: { editorId: id, isActive: !user.isActive },
    });

    res.json({ success: true, data: updated ? sanitizeUser(updated) : null });
  }

  async deleteProductEditor(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    const user = await userRepository.findById(id);
    if (!user || user.role !== 'PRODUCT_EDITOR') {
      res.status(404).json({ success: false, error: { message: 'Product Editor not found.' } });
      return;
    }

    await userRepository.delete(id);

    await auditService.log({
      action: 'DELETE',
      resource: 'PRODUCT_EDITOR',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL || 'admin',
      userRole: 'ADMIN',
      details: { editorId: id, editorEmail: user.email },
    });

    res.json({ success: true, message: 'Product Editor removed successfully.' });
  }

  // 17. Administrator Account Management (Strictly ADMIN only)
  async getAdmins(_req: AuthenticatedRequest, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    const allUsers = await userRepository.find();
    const admins = allUsers.filter(u => u.role === 'ADMIN');
    const safeAdmins = admins.map(a => sanitizeUser(a));
    res.json({ success: true, data: safeAdmins });
  }

  async createAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { name, email, username, password, phone, avatar } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ success: false, error: { message: 'Name, email, and password are required.' } });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name).trim();
    const cleanUsername = (username ? String(username).trim().toLowerCase() : cleanEmail.split('@')[0])
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 30);

    // CodeQL (CWE-1333): Non-backtracking RFC 5322 email regex with length bounds to prevent ReDoS
    const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

    if (!cleanName || cleanEmail.length > 254 || !EMAIL_REGEX.test(cleanEmail) || !cleanUsername || typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ success: false, error: { message: 'Provide a name, valid email, username, and password of at least 8 characters.' } });
      return;
    }

    const existingEmail = await userRepository.findByEmail(cleanEmail);
    if (existingEmail) {
      res.status(400).json({ success: false, error: { message: 'An account with this email already exists.' } });
      return;
    }

    if (await userRepository.findByUsername(cleanUsername)) {
      res.status(409).json({ success: false, error: { message: 'An account with this username already exists.' } });
      return;
    }

    let cleanAvatar = '';
    if (typeof avatar === 'string') {
      const trimmed = avatar.trim();
      if (
        trimmed.startsWith('https://') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('/api/upload/') ||
        trimmed.startsWith('data:image/')
      ) {
        cleanAvatar = trimmed.startsWith('data:image/') ? trimmed.slice(0, 5 * 1024 * 1024) : trimmed.slice(0, 2048);
      }
    }

    const passwordHash = hashPassword(String(password));
    const newAdmin: User = {
      id: `user_admin_${uuidv4().substring(0, 8)}`,
      name: cleanName,
      email: cleanEmail,
      username: cleanUsername,
      role: 'ADMIN',
      phone: phone ? String(phone).trim() : '',
      avatar: cleanAvatar,
      addresses: [],
      passwordHash,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await userRepository.create(newAdmin);

    await auditService.log({
      action: 'CREATE',
      resource: 'ADMIN_USER',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL || 'admin',
      userRole: 'ADMIN',
      details: { adminId: newAdmin.id, adminEmail: newAdmin.email, adminName: newAdmin.name, adminUsername: newAdmin.username },
    });

    res.status(201).json({
      success: true,
      data: sanitizeUser(newAdmin),
      message: 'New administrator account created successfully with full administrative permissions.',
    });
  }

  async toggleAdminStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (id === req.user?.id) {
      res.status(400).json({ success: false, error: { message: 'You cannot change the active status of your own administrator account.' } });
      return;
    }

    const targetUser = await userRepository.findById(id);
    if (!targetUser || targetUser.role !== 'ADMIN') {
      res.status(404).json({ success: false, error: { message: 'Administrator not found.' } });
      return;
    }

    // Ensure at least one active administrator remains
    if (targetUser.isActive) {
      const allUsers = await userRepository.find();
      const activeAdmins = allUsers.filter(u => u.role === 'ADMIN' && u.isActive && u.id !== id);
      if (activeAdmins.length === 0) {
        res.status(400).json({ success: false, error: { message: 'Cannot deactivate the only remaining active administrator in the system.' } });
        return;
      }
    }

    const updated = await userRepository.update(id, {
      isActive: !targetUser.isActive,
      updatedAt: new Date().toISOString(),
    });

    await auditService.log({
      action: 'UPDATE',
      resource: 'ADMIN_USER',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL || 'admin',
      userRole: 'ADMIN',
      details: { adminId: id, adminEmail: targetUser.email, isActive: !targetUser.isActive },
    });

    res.json({
      success: true,
      data: updated ? sanitizeUser(updated) : null,
      message: `Administrator ${updated?.isActive ? 'activated' : 'suspended'} successfully.`,
    });
  }

  async deleteAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (id === req.user?.id) {
      res.status(400).json({ success: false, error: { message: 'You cannot delete your own administrator account.' } });
      return;
    }

    const targetUser = await userRepository.findById(id);
    if (!targetUser || targetUser.role !== 'ADMIN') {
      res.status(404).json({ success: false, error: { message: 'Administrator not found.' } });
      return;
    }

    // Ensure at least one administrator remains
    const allUsers = await userRepository.find();
    const otherActiveAdmins = allUsers.filter(u =>
      u.role === 'ADMIN' && u.isActive !== false && u.id !== id
    );
    if (otherActiveAdmins.length === 0) {
      res.status(400).json({ success: false, error: { message: 'Cannot delete the administrator because no other active administrator would remain.' } });
      return;
    }

    await userRepository.delete(id);

    await auditService.log({
      action: 'DELETE',
      resource: 'ADMIN_USER',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL || 'admin',
      userRole: 'ADMIN',
      details: { adminId: id, adminEmail: targetUser.email },
    });

    res.json({ success: true, message: 'Administrator removed successfully.' });
  }

  // 18. Live Staff & Reseller Presence Telemetry
  async getOnlineStaff(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (req.user) {
      presenceService.recordHeartbeat(
        req.user,
        (req.query.currentPath as string) || '/admin',
        (req.query.device as string) || 'desktop'
      );
    }
    const staff = presenceService.getOnlineStaff();
    res.json({ success: true, count: staff.length, data: staff });
  }

  async recordHeartbeat(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: 'Authentication required' } });
      return;
    }
    const { currentPath, device } = req.body || {};
    const session = presenceService.recordHeartbeat(req.user, currentPath, device);
    res.json({ success: true, data: session });
  }

  // 19. API Keys & Third-Party Integrations (Tabby, Tamara, AI Chatbot)
  async getIntegrations(_req: AuthenticatedRequest, res: Response): Promise<void> {
    const config = await integrationRepository.getMaskedConfig();
    res.json({ success: true, data: config });
  }

  async updateIntegrations(req: AuthenticatedRequest, res: Response): Promise<void> {
    const updated = await integrationRepository.updateConfig(req.body || {});
    await auditService.log({
      action: 'UPDATE',
      resource: 'API_INTEGRATIONS',
      userId: req.user?.id || 'admin',
      userEmail: req.user?.email || ENV.ADMIN_DEFAULT_EMAIL || 'admin',
      userRole: 'ADMIN',
      details: {
        updatedSections: Object.keys(req.body || {}),
      },
    });
    res.json({ success: true, data: updated, message: 'API integration settings saved securely.' });
  }

  async checkIntegrationSetup(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { provider, overrides } = req.body || {};
    if (provider === 'tabby') {
      const result = await integrationCheckService.checkTabby(overrides);
      res.json({ success: true, data: result });
      return;
    }
    if (provider === 'tamara') {
      const result = await integrationCheckService.checkTamara(overrides);
      res.json({ success: true, data: result });
      return;
    }
    if (provider === 'chatbot') {
      const result = await integrationCheckService.checkChatbot(overrides);
      res.json({ success: true, data: result });
      return;
    }
    if (provider === 'all') {
      const [tabby, tamara, chatbot] = await Promise.all([
        integrationCheckService.checkTabby(),
        integrationCheckService.checkTamara(),
        integrationCheckService.checkChatbot(),
      ]);
      res.json({ success: true, data: { tabby, tamara, chatbot } });
      return;
    }

    res.status(400).json({
      success: false,
      error: { message: 'Provider must be "tabby", "tamara", "chatbot", or "all".' },
    });
  }
}

export const adminController = new AdminController();
