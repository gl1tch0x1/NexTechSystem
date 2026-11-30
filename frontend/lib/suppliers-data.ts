import { SupplierCompanyDetails, BuyerCompanyDetails } from '@/types';

export interface VerifiedSupplier {
  id: string;
  brand: string;
  displayName: string;
  vendorCode: string;
  tier: string;
  category: string;
  details: SupplierCompanyDetails;
  supportedSkus: {
    sku: string;
    name: string;
    category: string;
    standardCost: number;
    leadTimeDays: number;
  }[];
}

export const NEXTECH_BUYER_DETAILS: BuyerCompanyDetails = {
  legalName: 'NexTech Systems Commercial Enterprise FZ-LLC',
  taxRegistrationNumber: '100984710200003',
  corporateAddress: 'Dubai Silicon Oasis, Tech Park Tower A, Suite 902, PO Box 341041, Dubai, United Arab Emirates',
  contactPerson: 'NexTech Executive Procurement Desk',
  contactEmail: 'procurement@nextechsystems.com',
  contactPhone: '+971 4 399 1000',
  billingCurrency: 'AED',
};

// Supplier data should be managed through the database.
// This array is intentionally empty - add suppliers via the admin interface.
export const VERIFIED_SUPPLIERS: VerifiedSupplier[] = [];
