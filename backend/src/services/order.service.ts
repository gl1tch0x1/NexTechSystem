import crypto from 'crypto';
import { randomUUID as uuidv4 } from 'crypto';
import { orderRepository } from '../repositories/order.repository.js';
import { productRepository } from '../repositories/product.repository.js';
import { resellerRepository } from '../repositories/reseller.repository.js';
import { couponRepository } from '../repositories/coupon.repository.js';
import { pricingService } from './pricing.service.js';
import { inventoryService } from './inventory.service.js';
import { ebillService } from './ebill.service.js';
import { auditService } from './audit.service.js';
import { userRepository } from '../repositories/user.repository.js';
import { ENV } from '../config/env.js';
import { Order, OrderStatus, PaymentStatus, PaymentMethod, Address, OrderItem } from '../types/index.js';
import { dbStore } from '../config/db-store.js';
import { walletService } from './wallet.service.js';
import { notificationService } from './notification.service.js';

export interface CreateOrderDTO {
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  items: Array<{ productId: string; quantity: number; variantId?: string; locationId?: string }>;
  shippingAddress: Address;
  billingAddress: Address;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  walletAmountToUse?: number;
  notes?: string;
  customerType?: 'INDIVIDUAL' | 'BUSINESS';
  companyName?: string;
  tradeLicense?: string;
  trn?: string;
  contactPerson?: string;
  contactRole?: string;
  poNumber?: string;
  paymentTerms?: string;
  taxTreatment?: string;
  partnerTier?: string;
  skipPaymentAvailabilityCheck?: boolean; // For admin orders to allow any payment method
}

export class OrderService {
  private async restockItemsAtomically(items: OrderItem[]): Promise<void> {
    const restocked: OrderItem[] = [];
    try {
      for (const item of items) {
        const updated = await inventoryService.restock(
          item.productId,
          item.quantity,
          item.variantId
        );
        if (!updated) {
          throw new Error(`Inventory restock failed because product ${item.productId} was not found.`);
        }
        restocked.push(item);
      }
    } catch (error) {
      const rollbackErrors: string[] = [];
      for (const item of restocked.reverse()) {
        try {
          await inventoryService.deductStock([{
            productId: item.productId,
            quantity: item.quantity,
            variantId: item.variantId,
          }]);
        } catch (rollbackError) {
          rollbackErrors.push(
            `${item.productId}: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`
          );
        }
      }
      if (rollbackErrors.length > 0) {
        throw new Error(
          `Inventory restock failed (${error instanceof Error ? error.message : String(error)}); rollback failed: ${rollbackErrors.join('; ')}`
        );
      }
      throw error;
    }
  }

  private async deductRestockedItemsForRollback(items: OrderItem[]): Promise<void> {
    const rollbackErrors: string[] = [];
    for (const item of [...items].reverse()) {
      try {
        await inventoryService.deductStock([{
          productId: item.productId,
          quantity: item.quantity,
          variantId: item.variantId,
        }]);
      } catch (rollbackError) {
        rollbackErrors.push(
          `${item.productId}: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`
        );
      }
    }
    if (rollbackErrors.length > 0) {
      throw new Error(`Inventory rollback failed: ${rollbackErrors.join('; ')}`);
    }
  }

  async createOrder(dto: CreateOrderDTO): Promise<Order> {
    if (!dto.items || dto.items.length === 0) {
      throw new Error('Order must contain at least one item');
    }

    for (const item of dto.items) {
      if (!item || !item.productId || typeof item.productId !== 'string') {
        throw new Error('Invalid order item: productId is required');
      }
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0 || qty > 999) {
        throw new Error(`Invalid quantity for item "${item.productId}". Must be a positive integer between 1 and 999.`);
      }
      item.quantity = qty;
    }

    // 1. Fetch products map from authoritative DB
    const productIds = dto.items.map(it => it.productId);
    const productsMap = new Map<string, any>();
    for (const pid of productIds) {
      const p = await productRepository.findById(pid);
      if (!p) {
        throw new Error(`Product not found: ${pid}`);
      }
      if (!p.isActive || p.approvalStatus !== 'APPROVED') {
        throw new Error(`Product is currently not available for purchase: ${p.name}`);
      }
      productsMap.set(pid, p);
    }



    let userWalletBalance = 0;
    if (dto.walletAmountToUse && dto.walletAmountToUse > 0) {
      const wallet = await walletService.getOrCreateWallet(dto.userId);
      userWalletBalance = wallet.balance || 0;
    }

    // 3. Authoritative pricing calculation
    const pricing = await pricingService.calculateOrderTotals({
      items: dto.items,
      productsMap,
      couponCode: dto.couponCode,
      taxTreatment: dto.taxTreatment,
      paymentMethod: dto.paymentMethod,
      shippingAddress: dto.shippingAddress,
      userId: dto.userId,
      requestedWalletDeduction: dto.walletAmountToUse,
      userWalletBalance,
      skipPaymentAvailabilityCheck: dto.skipPaymentAvailabilityCheck,
    });

    return dbStore.runTransaction(async () => {
      // 4. Atomic verify stock availability under transaction lock (eliminates TOCTOU race conditions)
      const aggregatedStockRequests = new Map<string, { productId: string; quantity: number; variantId?: string }>();
      for (const item of dto.items) {
        const key = `${item.productId}|${item.variantId || ''}`;
        const existing = aggregatedStockRequests.get(key);
        if (existing) existing.quantity += item.quantity;
        else aggregatedStockRequests.set(key, {
          productId: item.productId,
          quantity: item.quantity,
          variantId: item.variantId,
        });
      }
      for (const item of aggregatedStockRequests.values()) {
        const { available, currentStock, allowsBackorder } = await inventoryService.checkStock(
          item.productId,
          item.quantity,
          item.variantId
        );
        if (!available && !allowsBackorder) {
          const prod = productsMap.get(item.productId);
          const variantName = item.variantId && prod?.variants
            ? ` (${prod.variants.find((v: any) => v.id === item.variantId)?.title || 'Variant'})`
            : '';
          throw new Error(`Insufficient stock for "${prod?.name}${variantName}". Only ${currentStock} remaining.`);
        }
      }

      // 5. Atomic coupon quota verification under transaction lock
      if (pricing.appliedCoupon) {
        const freshCoupon = await couponRepository.findById(pricing.appliedCoupon.id);
        if (!freshCoupon || !freshCoupon.isActive) {
          throw new Error('Applied promotional coupon is no longer valid or active.');
        }
        if (freshCoupon.usageLimit && freshCoupon.usageCount >= freshCoupon.usageLimit) {
          throw new Error(`Promotional coupon "${freshCoupon.code}" usage limit has been reached.`);
        }
        if (dto.userId && freshCoupon.perUserLimit && freshCoupon.perUserLimit > 0) {
          const userOrders = await orderRepository.find({
            where: [
              { field: 'userId', operator: '==', value: dto.userId },
              { field: 'couponCode', operator: '==', value: freshCoupon.code },
            ],
          });
          const activeOrders = userOrders.filter(o => o.orderStatus !== 'CANCELLED');
          if (activeOrders.length >= freshCoupon.perUserLimit) {
            throw new Error(`You have already reached the maximum redemption limit for coupon "${freshCoupon.code}".`);
          }
        }
      }

      // 6. Cryptographically secure collision-free order number generation (CWE-338 compliant)
      let orderNumber = '';
      for (let attempt = 0; attempt < 5; attempt++) {
        const randInt = crypto.randomInt(100000, 1000000);
        const candidate = `ORD-${new Date().getFullYear()}-${randInt}`;
        const existing = await orderRepository.findByOrderNumber(candidate);
        if (!existing) {
          orderNumber = candidate;
          break;
        }
      }
      if (!orderNumber) {
        orderNumber = `ORD-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      }
      const orderId = `order_${uuidv4()}`;

      // 7. Decrement inventory
      await inventoryService.deductStock(dto.items);

      // 8. Increment coupon usage if applied
      if (pricing.appliedCoupon) {
        const freshCoupon = await couponRepository.findById(pricing.appliedCoupon.id);
        await couponRepository.update(pricing.appliedCoupon.id, {
          usageCount: ((freshCoupon?.usageCount ?? pricing.appliedCoupon.usageCount) || 0) + 1,
        });
      }

      // 9. Debit digital wallet balance atomically if wallet discount was applied
      if (pricing.walletAmountUsed && pricing.walletAmountUsed > 0) {
        await walletService.debitWallet({
          userId: dto.userId,
          amount: pricing.walletAmountUsed,
          referenceId: orderId,
          reason: `Payment deduction for order #${orderNumber}`,
        });
      }



      // 7. Format order items with seller attribution and variant specifics
      const orderItems: OrderItem[] = pricing.items.map(item => {
        const prod = productsMap.get(item.productId);
        return {
          productId: item.productId,
          variantId: item.variantId,
          variantTitle: item.variantTitle,
          options: item.options,
          productName: item.productName,
          sku: item.sku,
          slug: item.slug,
          thumbnail: item.image,
          quantity: item.quantity,
          unitPrice: item.salePrice || item.price,
          discount: item.salePrice ? item.price - item.salePrice : 0,
          chargeTax: item.chargeTax,
          subtotal: item.subtotal,
          sellerType: item.sellerType,
          resellerId: item.resellerId,
          resellerCode: item.resellerCode,
          specifications: prod?.specifications,
        };
      });

      // 8. Determine approval requirement based on stock origin
      const hasResellerStock = orderItems.some(
        item => item.sellerType === 'RESELLER' || Boolean(item.resellerId)
      );

      const isBnpl = dto.paymentMethod === 'TAMARA' || dto.paymentMethod === 'TABBY';

      const initialOrderStatus: OrderStatus = hasResellerStock
        ? 'PENDING_APPROVAL'
        : (pricing.total === 0
            ? 'PROCESSING'
            : (dto.paymentMethod === 'COD' || dto.paymentMethod === 'IN_STORE' ? 'CONFIRMED' : 'PENDING'));

      const initialHistoryNote = hasResellerStock
        ? 'Order contains partner/reseller fulfilled items. Status: Pending to Approve. Awaiting executive/admin verification.'
        : (pricing.total === 0
            ? 'Order paid in full via digital wallet ledger balance. Processing order for dispatch.'
            : (isBnpl
                ? `Order initiated via ${dto.paymentMethod} BNPL. Awaiting customer authorization and installment approval.`
                : (dto.paymentMethod === 'IN_STORE'
                    ? 'Order confirmed for In-Store Pickup & Payment. Reserved for customer at showroom.'
                    : (dto.paymentMethod === 'COD'
                        ? 'Order confirmed for Cash on Delivery. Sourced directly from NexTech Inventory.'
                        : `Order created. Awaiting verified settlement via ${dto.paymentMethod}.`))));

      // 9. Construct Order
      const newOrder: Order = {
        id: orderId,
        orderNumber,
        userId: dto.userId,
        customerName: dto.customerName,
        customerEmail: dto.customerEmail,
        customerPhone: dto.customerPhone,
        items: orderItems,
        subtotal: pricing.subtotal,
        discount: pricing.discount,
        couponCode: pricing.couponCode,
        inStoreDiscount: pricing.inStoreDiscount,
        inStoreDiscountRate: pricing.inStoreDiscountRate,
        walletAmountUsed: pricing.walletAmountUsed || 0,
        tax: pricing.tax,
        taxRate: pricing.taxRate,
        shippingFee: pricing.shippingFee,
        paymentSurcharge: pricing.paymentSurcharge,
        paymentSurchargeRate: pricing.paymentSurchargeRate,
        codFee: pricing.codFee,
        total: pricing.total,
        currency: pricing.currency,
        paymentMethod: dto.paymentMethod,
        paymentStatus: (pricing.total === 0) ? 'PAID' : 'PENDING',
        inStoreReservationExpiry: dto.paymentMethod === 'IN_STORE'
          ? new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
          : ((isBnpl || dto.paymentMethod === 'CREDIT_CARD')
              ? new Date(Date.now() + 60 * 60 * 1000).toISOString() // 60-minute reservation hold for digital checkouts
              : undefined),
        orderStatus: initialOrderStatus,
        shippingAddress: dto.shippingAddress,
        billingAddress: dto.billingAddress,
        notes: dto.notes,
        customerType: dto.customerType || (dto.companyName ? 'BUSINESS' : 'INDIVIDUAL'),
        companyName: dto.companyName,
        tradeLicense: dto.tradeLicense,
        trn: dto.trn,
        contactPerson: dto.contactPerson,
        contactRole: dto.contactRole,
        poNumber: dto.poNumber,
        paymentTerms: dto.paymentTerms,
        taxTreatment: dto.taxTreatment,
        partnerTier: dto.partnerTier,
        statusHistory: [
          {
            status: initialOrderStatus,
            note: initialHistoryNote,
            timestamp: new Date().toISOString(),
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const createdOrder = await orderRepository.create(newOrder);

      // 10. Generate E-Bill Digital Invoice
      const eBill = await ebillService.generateEBill(createdOrder);
      await orderRepository.update(createdOrder.id, { eBillId: eBill.id });

      // 11. Update reseller sales statistics
      for (const item of orderItems) {
        if (item.resellerId) {
          const reseller = await resellerRepository.findById(item.resellerId);
          if (reseller) {
            await resellerRepository.update(reseller.id, {
              salesStats: {
                totalRevenue: (reseller.salesStats?.totalRevenue || 0) + item.subtotal,
                totalOrders: (reseller.salesStats?.totalOrders || 0) + 1,
                unitsSold: (reseller.salesStats?.unitsSold || 0) + item.quantity,
              },
            });
          }
        }
      }

      // 12. Audit Log
      await auditService.log({
        userId: dto.userId,
        userEmail: dto.customerEmail,
        userRole: 'CUSTOMER',
        action: 'ORDER_CREATED',
        resource: 'orders',
        resourceId: createdOrder.id,
        details: {
          orderNumber,
          total: pricing.total,
          itemCount: orderItems.length,
          status: initialOrderStatus,
          hasResellerStock,
        },
      });

      // 13. Human-in-the-Loop Orchestration: Dispatch to Admin Dashboard, Email, Discord & Telegram
      // Only triggered when order contains reseller stock requiring executive approval
      if (hasResellerStock) {
        notificationService.notifyNewOrderPendingApproval(createdOrder).catch(err => {
          console.error('[OrderService] HITL Notification dispatch error:', err);
        });
      }

      return createdOrder;
    });
  }

  async getOrderById(id: string): Promise<Order | null> {
    if (!id) return null;
    const order = await orderRepository.findById(id);
    if (order) return order;
    return orderRepository.findByOrderNumber(id);
  }

  async getOrdersByUser(userId: string): Promise<Order[]> {
    return orderRepository.findByUserId(userId);
  }

  async getOrdersByReseller(resellerId: string): Promise<Order[]> {
    return orderRepository.findByResellerId(resellerId);
  }

  async getAllOrders(): Promise<Order[]> {
    return orderRepository.find({ orderBy: { field: 'createdAt', direction: 'desc' } });
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    note?: string,
    adminUserId?: string,
    items?: OrderItem[],
    cargoDetails?: any,
    trackingNumber?: string,
    carrier?: string
  ): Promise<Order | null> {
    const order = await this.getOrderById(orderId);
    if (!order) return null;

    const newHistory = [
      ...order.statusHistory,
      {
        status,
        note: note || `Status updated to ${status}`,
        timestamp: new Date().toISOString(),
        updatedBy: adminUserId,
      },
    ];

    const updates: any = {
      orderStatus: status,
      paymentStatus: status === 'DELIVERED' && (order.paymentMethod === 'COD' || order.paymentMethod === 'IN_STORE') ? 'PAID' : order.paymentStatus,
      statusHistory: newHistory,
    };

    if (items && Array.isArray(items) && items.length > 0) {
      updates.items = items;
    }
    if (cargoDetails) {
      updates.cargoDetails = { ...(order.cargoDetails || {}), ...cargoDetails };
    }
    if (trackingNumber) {
      updates.trackingNumber = trackingNumber;
    }
    if (carrier) {
      updates.carrier = carrier;
    }

    const updated = await orderRepository.update(order.id, updates);

    if (adminUserId) {
      const actingAdmin = await userRepository.findById(adminUserId);
      await auditService.log({
        userId: adminUserId,
        userEmail: actingAdmin?.email || ENV.ADMIN_DEFAULT_EMAIL,
        userRole: 'ADMIN',
        action: `ORDER_STATUS_${status}`,
        resource: 'orders',
        resourceId: order.id,
        details: { previousStatus: order.orderStatus, newStatus: status, note, carrier, trackingNumber },
      });
    }

    return updated;
  }

  async updateOrderCargo(
    orderId: string,
    cargoPayload: {
      carrier?: string;
      trackingNumber?: string;
      cargoDetails?: any;
      note?: string;
    },
    adminUserId?: string
  ): Promise<Order | null> {
    const order = await this.getOrderById(orderId);
    if (!order) return null;

    const mergedCargo = {
      ...(order.cargoDetails || {}),
      ...(cargoPayload.cargoDetails || {}),
      carrier: cargoPayload.carrier || cargoPayload.cargoDetails?.carrier || order.carrier,
      trackingNumber: cargoPayload.trackingNumber || cargoPayload.cargoDetails?.trackingNumber || order.trackingNumber,
      updatedAt: new Date().toISOString(),
    };

    const updates: any = {
      cargoDetails: mergedCargo,
      carrier: mergedCargo.carrier,
      trackingNumber: mergedCargo.trackingNumber,
    };

    const newHistory = [
      ...order.statusHistory,
      {
        status: order.orderStatus,
        note: cargoPayload.note || `Cargo manifest & dispatch details updated (${mergedCargo.carrier || 'Carrier'} - ${mergedCargo.trackingNumber || mergedCargo.waybillNumber || 'AWB'})`,
        timestamp: new Date().toISOString(),
        updatedBy: adminUserId,
      },
    ];
    updates.statusHistory = newHistory;

    const updated = await orderRepository.update(order.id, updates);

    if (adminUserId) {
      const actingAdmin = await userRepository.findById(adminUserId);
      await auditService.log({
        userId: adminUserId,
        userEmail: actingAdmin?.email || ENV.ADMIN_DEFAULT_EMAIL,
        userRole: 'ADMIN',
        action: 'ORDER_CARGO_UPDATED',
        resource: 'orders',
        resourceId: order.id,
        details: { carrier: mergedCargo.carrier, trackingNumber: mergedCargo.trackingNumber },
      });
    }

    return updated;
  }

  async updatePaymentStatus(
    orderId: string,
    status: PaymentStatus,
    paymentReference?: string,
    paymentMetadata?: any,
    note?: string
  ): Promise<Order | null> {
    const order = await this.getOrderById(orderId);
    if (!order) return null;

    let targetOrderStatus = order.orderStatus;
    if (status === 'PAID') {
      targetOrderStatus = order.orderStatus === 'PENDING' ? 'PROCESSING' : order.orderStatus;
    } else if (status === 'FAILED') {
      targetOrderStatus = order.orderStatus === 'PENDING' ? 'CANCELLED' : order.orderStatus;
    }

    const historyEntry = {
      status: targetOrderStatus,
      note: note || `Payment status updated to ${status}${paymentReference ? ` (Ref: ${paymentReference})` : ''}`,
      timestamp: new Date().toISOString(),
    };

    const updates: any = {
      paymentStatus: status,
      orderStatus: targetOrderStatus,
      statusHistory: [...(order.statusHistory || []), historyEntry],
    };

    if (paymentReference) {
      updates.paymentReference = paymentReference;
    }

    if (paymentMetadata) {
      updates.paymentMetadata = {
        ...(order.paymentMetadata || {}),
        ...paymentMetadata,
      };
    }

    const updated = await orderRepository.update(order.id, updates);
    return updated;
  }

  async approveOrder(
    orderId: string,
    channel: 'DASHBOARD' | 'DISCORD' | 'TELEGRAM' | 'EMAIL' | 'CHATOPS',
    approverId?: string,
    note?: string
  ): Promise<Order> {
    const order = await this.getOrderById(orderId);
    if (!order) {
      throw new Error(`Order not found: ${orderId}`);
    }

    if (order.orderStatus !== 'PENDING_APPROVAL') {
      if (order.orderStatus === 'CONFIRMED') {
        return order; // Idempotent return if already confirmed
      }
      throw new Error(`Order #${order.orderNumber} is in '${order.orderStatus}' status and cannot be approved.`);
    }

    const approvalNote = note || `Order verified and approved by admin via ${channel}. Inventory allocation confirmed.`;
    const newHistory = [
      ...order.statusHistory,
      {
        status: 'CONFIRMED' as OrderStatus,
        note: approvalNote,
        timestamp: new Date().toISOString(),
        updatedBy: approverId || `CHATOPS_${channel}`,
      },
    ];

    const updated = await orderRepository.update(order.id, {
      orderStatus: 'CONFIRMED',
      statusHistory: newHistory,
      updatedAt: new Date().toISOString(),
    });

    if (!updated) {
      throw new Error(`Failed to update order status for ${orderId}`);
    }

    // Audit log
    await auditService.log({
      userId: approverId || 'system_chatops',
      userEmail: approverId ? ENV.ADMIN_DEFAULT_EMAIL : 'chatops@nextech.com',
      userRole: 'ADMIN',
      action: 'ORDER_APPROVED_HITL',
      resource: 'orders',
      resourceId: order.id,
      details: {
        orderNumber: order.orderNumber,
        channel,
        approverId,
        note: approvalNote,
      },
    });

    return updated;
  }

  async rejectOrder(
    orderId: string,
    channel: 'DASHBOARD' | 'DISCORD' | 'TELEGRAM' | 'EMAIL' | 'CHATOPS',
    approverId?: string,
    reason?: string
  ): Promise<Order> {
    const order = await this.getOrderById(orderId);
    if (!order) {
      throw new Error(`Order not found: ${orderId}`);
    }

    if (order.orderStatus !== 'PENDING_APPROVAL') {
      if (order.orderStatus === 'CANCELLED') {
        return order; // Idempotent return if already cancelled
      }
      throw new Error(`Order #${order.orderNumber} is in '${order.orderStatus}' status and cannot be rejected.`);
    }

    return dbStore.runTransaction(async () => {
      await this.restockItemsAtomically(order.items);

      const rejectionNote = reason || `Order rejected by administrator via ${channel}. Reserved inventory stock restored.`;
      const newHistory = [
        ...order.statusHistory,
        {
          status: 'CANCELLED' as OrderStatus,
          note: rejectionNote,
          timestamp: new Date().toISOString(),
          updatedBy: approverId || `CHATOPS_${channel}`,
        },
      ];

      const updated = await orderRepository.update(order.id, {
        orderStatus: 'CANCELLED',
        statusHistory: newHistory,
        updatedAt: new Date().toISOString(),
      });

      if (!updated) {
        await this.deductRestockedItemsForRollback(order.items);
        throw new Error(`Failed to update order status for ${orderId}`);
      }

      await auditService.log({
      userId: approverId || 'system_chatops',
      userEmail: approverId ? ENV.ADMIN_DEFAULT_EMAIL : 'chatops@nextech.com',
      userRole: 'ADMIN',
      action: 'ORDER_REJECTED_HITL',
      resource: 'orders',
      resourceId: order.id,
      details: {
        orderNumber: order.orderNumber,
        channel,
        approverId,
        reason: rejectionNote,
      },
      });

      return updated;
    });
  }

  /**
   * General-purpose order cancellation with automatic multi-warehouse inventory restocking
   */
  async cancelOrder(
    orderId: string,
    reason?: string,
    cancelledBy: string = 'system',
    actorRole: string = 'ADMIN'
  ): Promise<Order> {
    const order = await this.getOrderById(orderId);
    if (!order) {
      throw new Error(`Order not found: ${orderId}`);
    }

    if (order.orderStatus === 'CANCELLED') {
      return order; // Idempotent return
    }

    if (order.orderStatus === 'SHIPPED' || order.orderStatus === 'DELIVERED') {
      throw new Error(`Order #${order.orderNumber} is already '${order.orderStatus}' and cannot be cancelled.`);
    }

    return dbStore.runTransaction(async () => {
      // 1. Restock inventory for items atomically
      await this.restockItemsAtomically(order.items);

      // 2. Refund wallet deduction if wallet was used
      let walletRefunded = false;
      if (order.walletAmountUsed && order.walletAmountUsed > 0) {
        try {
          await walletService.creditWallet({
            userId: order.userId,
            amount: order.walletAmountUsed,
            referenceId: order.id,
            reason: `Wallet refund for cancelled order #${order.orderNumber}`,
          });
          walletRefunded = true;
        } catch (error) {
          await this.deductRestockedItemsForRollback(order.items);
          throw error;
        }
      }

      const cancellationNote = reason || `Order cancelled by ${actorRole.toLowerCase()}. Reserved warehouse inventory restored.`;
      const newHistory = [
        ...order.statusHistory,
        {
          status: 'CANCELLED' as OrderStatus,
          note: cancellationNote,
          timestamp: new Date().toISOString(),
          updatedBy: cancelledBy,
        },
      ];

      const updated = await orderRepository.update(order.id, {
        orderStatus: 'CANCELLED',
        statusHistory: newHistory,
        updatedAt: new Date().toISOString(),
      });

      if (!updated) {
        await this.deductRestockedItemsForRollback(order.items);
        if (walletRefunded) {
          await walletService.debitWallet({
            userId: order.userId,
            amount: order.walletAmountUsed,
            referenceId: order.id,
            reason: `Rollback wallet refund for failed cancellation of order #${order.orderNumber}`,
          });
        }
        throw new Error(`Failed to update order status for ${orderId}`);
      }

      await auditService.log({
        userId: cancelledBy,
        userEmail: actorRole === 'ADMIN' ? ENV.ADMIN_DEFAULT_EMAIL : 'customer@nextech.com',
        userRole: (actorRole as any) || 'ADMIN',
        action: 'ORDER_CANCELLED_RESTOCKED',
        resource: 'orders',
        resourceId: order.id,
        details: {
          orderNumber: order.orderNumber,
          cancelledBy,
          reason: cancellationNote,
          restockedItems: order.items.length,
        },
      });

      return updated;
    });
  }

  async releaseExpiredInStoreReservations(): Promise<number> {
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const orders = await orderRepository.find({
      where: [
        { field: 'paymentStatus', operator: '==', value: 'PENDING' },
      ],
    });

    let releasedCount = 0;
    for (const order of orders) {
      if (order.orderStatus === 'CANCELLED' || order.orderStatus === 'DELIVERED' || order.orderStatus === 'SHIPPED') {
        continue;
      }

      const isInStoreExpired = Boolean(order.inStoreReservationExpiry && order.inStoreReservationExpiry < nowIso);
      const isOnlineExpired = Boolean(
        (order.paymentMethod === 'TAMARA' || order.paymentMethod === 'TABBY' || order.paymentMethod === 'CREDIT_CARD') &&
        (nowMs - new Date(order.createdAt).getTime() > 60 * 60 * 1000) // 60 minutes hold timeout
      );

      if (isInStoreExpired || isOnlineExpired) {
        const expiryReason = isInStoreExpired
          ? 'In-store showroom pickup reservation expired after 48 hours. Inventory hold released automatically.'
          : 'Online checkout session expired after 60 minutes without payment authorization. Inventory hold released.';

        try {
          await dbStore.runTransaction(async () => {
            await this.restockItemsAtomically(order.items);
            const newHistory = [
              ...order.statusHistory,
              {
                status: 'CANCELLED' as OrderStatus,
                note: expiryReason,
                timestamp: nowIso,
                updatedBy: 'SYSTEM_EXPIRY_CRON',
              },
            ];
            const updated = await orderRepository.update(order.id, {
              orderStatus: 'CANCELLED',
              statusHistory: newHistory,
              updatedAt: nowIso,
            });
            if (!updated) {
              await this.deductRestockedItemsForRollback(order.items);
              throw new Error(`Failed to cancel expired order ${order.id}`);
            }
            await auditService.log({
              userId: 'system',
              userEmail: 'system@nextech.com',
              userRole: 'ADMIN',
              action: 'ORDER_EXPIRED_RESTOCKED',
              resource: 'orders',
              resourceId: order.id,
              details: { orderNumber: order.orderNumber, reason: expiryReason },
            });
          });
          releasedCount++;
        } catch (err) {
          console.error(
            '[OrderService] Failed to release expired hold for order:',
            String(order.id).replace(/\r|\n/g, ''),
            err
          );
        }
      }
    }
    return releasedCount;
  }
}

export const orderService = new OrderService();
