import { ENV } from './env.js';
import { settingsRepository } from '../repositories/audit.repository.js';
import { DEFAULT_PAYMENT_METHOD_SETTINGS, PaymentMethod } from '../types/index.js';

/**
 * Checks if a payment method is available based on admin settings.
 * For customer-facing payment selection, this should be the source of truth.
 */
export async function getPaymentMethodAvailability(): Promise<Record<PaymentMethod, boolean>> {
  try {
    const settings = await settingsRepository.getSettings();
    const methodSettings = settings.paymentMethodSettings || DEFAULT_PAYMENT_METHOD_SETTINGS;
    return {
      CREDIT_CARD: Boolean(methodSettings.CREDIT_CARD),
      TABBY: Boolean(methodSettings.TABBY),
      TAMARA: Boolean(methodSettings.TAMARA),
      BANK_TRANSFER: Boolean(methodSettings.BANK_TRANSFER),
      COD: Boolean(methodSettings.COD),
      IN_STORE: Boolean(methodSettings.IN_STORE),
      WALLET: false, // Not a selectable checkout payment method
    };
  } catch {
    // Fallback to defaults if settings unavailable
    return {
      CREDIT_CARD: DEFAULT_PAYMENT_METHOD_SETTINGS.CREDIT_CARD,
      TABBY: DEFAULT_PAYMENT_METHOD_SETTINGS.TABBY,
      TAMARA: DEFAULT_PAYMENT_METHOD_SETTINGS.TAMARA,
      BANK_TRANSFER: DEFAULT_PAYMENT_METHOD_SETTINGS.BANK_TRANSFER,
      COD: DEFAULT_PAYMENT_METHOD_SETTINGS.COD,
      IN_STORE: DEFAULT_PAYMENT_METHOD_SETTINGS.IN_STORE,
      WALLET: false,
    };
  }
}

/**
 * Validates whether a payment method is available.
 * Throws an error if the method is not enabled in admin settings.
 */
export async function validatePaymentMethodAvailability(method: PaymentMethod): Promise<void> {
  const availability = await getPaymentMethodAvailability();
  if (!availability[method]) {
    throw new Error(`Payment method ${method} is currently unavailable. Please select a different payment method.`);
  }
}

export async function serviceAvailability() {
  const production = ENV.NODE_ENV === 'production' || process.env.NODE_ENV === 'production';
  const payments = await getPaymentMethodAvailability();
  return {
    emailDelivery: Boolean(ENV.RESEND_API_KEY) || !production,
    orderEmailVerificationRequired: ENV.REQUIRE_ORDER_EMAIL_OTP,
    payments: {
      TAMARA: payments.TAMARA,
      TABBY: payments.TABBY,
      CREDIT_CARD: payments.CREDIT_CARD,
      BANK_TRANSFER: payments.BANK_TRANSFER,
      COD: payments.COD,
      IN_STORE: payments.IN_STORE,
    },
  };
}