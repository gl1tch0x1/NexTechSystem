import { rateLimit, ipKeyGenerator, RateLimitRequestHandler } from 'express-rate-limit';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Request } from 'express';
import { ENV } from '../config/env.js';
import { getClientIp } from './cloudflare-security.middleware.js';

const isDevOrTest = process.env.NODE_ENV === 'test' || process.env.NODE_ENV !== 'production';

/** Short, non-reversible fingerprint so raw session tokens are never kept as limiter keys. */
const fingerprintToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex').slice(0, 40);

/**
 * Credential endpoints must always be keyed by the caller's real IP. Keying them
 * by a caller-supplied token would let an attacker rotate tokens to bypass
 * brute-force protection.
 */
const ipKeyGeneratorFor = (req: Request): string => ipKeyGenerator(getClientIp(req));

/**
 * The storefront runs on Vercel and proxies every browser request to this API
 * from a small pool of server egress IPs. Keying every request by IP makes all
 * visitors share one bucket and locks the whole store out (HTTP 429). Use the
 * authenticated session as the bucket for bearer-authenticated requests, and
 * fall back to the client IP for anonymous traffic.
 */
const sessionOrIpKeyGenerator = (req: Request): string => {
  const authorization = req.headers.authorization;
  const bearer = typeof authorization === 'string'
    ? authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim()
    : undefined;

  let candidate = bearer;
  if (!candidate) {
    const cookieHeader = req.headers.cookie;
    const cookieToken = typeof cookieHeader === 'string'
      ? cookieHeader.match(/(?:^|;\s*)auth_token=([^;]+)/)?.[1]
      : undefined;
    if (cookieToken) {
      try {
        candidate = decodeURIComponent(cookieToken);
      } catch {
        candidate = cookieToken;
      }
    }
  }

  if (candidate && candidate.split('.').length === 3) {
    try {
      // Only a genuinely signed session may claim its own bucket; otherwise a
      // caller could rotate made-up tokens to dodge the shared IP limit.
      const decoded = jwt.verify(candidate, ENV.JWT_SECRET, { algorithms: ['HS256'] }) as any;
      if (decoded && typeof decoded.id === 'string' && !decoded.mfaPending) {
        return `session:${fingerprintToken(candidate)}`;
      }
    } catch {
      // Invalid/expired token: fall back to the client IP bucket.
    }
  }
  return `ip:${ipKeyGeneratorFor(req)}`;
};

const isLocalhost = (req: Request): boolean => {
  const ip = getClientIp(req);
  return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost' || ip.includes('127.0.0.1');
};

/**
 * Global REST API rate limiter
 */
export const apiLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isDevOrTest ? 50000 : 1000,
  skip: (req) => isDevOrTest && isLocalhost(req),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: sessionOrIpKeyGenerator,
  message: {
    success: false,
    error: {
      code: 'API_RATE_LIMIT_EXCEEDED',
      message: 'Too many API requests from this IP. Please try again after 15 minutes.',
    },
  },
});

/**
 * Authentication & Identity rate limiter
 * Prevents credential stuffing, brute-force login, and registration spam
 */
export const authLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  // Credential attempts are always bucketed per real IP. Per-account lockout
  // (5 failures) plus the brute-force guard still block credential stuffing.
  limit: isDevOrTest ? 10000 : 300,
  skip: (req) => isDevOrTest && isLocalhost(req),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: ipKeyGeneratorFor,
  message: {
    success: false,
    error: {
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts. Please try again after 15 minutes.',
    },
  },
});

/**
 * Digital Wallet & Financial Transactions rate limiter
 * Protects balance queries, add-funds, and ledger modifications
 */
export const walletLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isDevOrTest ? 10000 : 120,
  skip: (req) => isDevOrTest && isLocalhost(req),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: sessionOrIpKeyGenerator,
  message: {
    success: false,
    error: {
      code: 'WALLET_RATE_LIMIT_EXCEEDED',
      message: 'Too many wallet transactions requested from this client. Please try again later.',
    },
  },
});

/**
 * Security Challenge & Turnstile Verification rate limiter
 * Protects anti-bot verification and edge status endpoints
 */
export const securityLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isDevOrTest ? 10000 : 100,
  skip: (req) => isDevOrTest && isLocalhost(req),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: ipKeyGeneratorFor,
  message: {
    success: false,
    error: {
      code: 'SECURITY_RATE_LIMIT_EXCEEDED',
      message: 'Too many security challenge verifications requested. Please try again later.',
    },
  },
});

/**
 * Order Placement & Checkout rate limiter
 */
export const orderLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isDevOrTest ? 10000 : 100,
  skip: (req) => isDevOrTest && isLocalhost(req),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: sessionOrIpKeyGenerator,
  message: {
    success: false,
    error: {
      code: 'ORDER_RATE_LIMIT_EXCEEDED',
      message: 'Too many orders processed from this client. Please try again later.',
    },
  },
});

/**
 * Reseller Multi-Tenant Portal Operations rate limiter
 */
export const resellerLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isDevOrTest ? 10000 : 200,
  skip: (req) => isDevOrTest && isLocalhost(req),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: sessionOrIpKeyGenerator,
  message: {
    success: false,
    error: {
      code: 'RESELLER_RATE_LIMIT_EXCEEDED',
      message: 'Too many reseller portal requests from this client. Please try again later.',
    },
  },
});

/**
 * Enterprise Administration rate limiter
 */
export const adminLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: isDevOrTest ? 10000 : 300,
  skip: (req) => isDevOrTest && isLocalhost(req),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: sessionOrIpKeyGenerator,
  message: {
    success: false,
    error: {
      code: 'ADMIN_RATE_LIMIT_EXCEEDED',
      message: 'Too many admin operations executed. Please try again later.',
    },
  },
});
