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

/** Linear-time bearer extraction (no backtracking regex on untrusted headers). */
function readBearerToken(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const trimmed = header.trimStart();
  const prefix = 'bearer ';
  if (trimmed.slice(0, prefix.length).toLowerCase() !== prefix) return undefined;
  const token = trimmed.slice(prefix.length).trim();
  return token || undefined;
}

/** Linear-time cookie lookup; avoids a regex over the caller-controlled header. */
function readCookieToken(header: string | undefined): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== 'auth_token') continue;
    const value = part.slice(separator + 1).trim();
    return value || undefined;
  }
  return undefined;
}

/**
 * Returns a bucket key only when the token is proven genuine by `jwt.verify`.
 * The decision is made entirely by signature verification, never by the shape
 * of caller-supplied input, so rotating made-up tokens cannot dodge the limit.
 */
const verifiedSessionKey = (candidate: string | undefined): string | undefined => {
  if (!candidate) return undefined;
  try {
    const decoded = jwt.verify(candidate, ENV.JWT_SECRET, { algorithms: ['HS256'] });
    if (
      decoded
      && typeof decoded === 'object'
      && typeof (decoded as { id?: unknown }).id === 'string'
      && !(decoded as { mfaPending?: unknown }).mfaPending
    ) {
      return `session:${fingerprintToken(candidate)}`;
    }
  } catch {
    // Invalid/expired token: caller gets the shared IP bucket.
  }
  return undefined;
};

/**
 * The storefront runs on Vercel and proxies every browser request to this API
 * from a small pool of server egress IPs. Keying every request by IP makes all
 * visitors share one bucket and locks the whole store out (HTTP 429). Use the
 * authenticated session as the bucket for authenticated requests, and fall
 * back to the client IP for anonymous traffic.
 */
const sessionOrIpKeyGenerator = (req: Request): string => {
  let candidate = readBearerToken(req.headers.authorization);
  if (!candidate) {
    const cookieToken = readCookieToken(req.headers.cookie);
    if (cookieToken) {
      try {
        candidate = decodeURIComponent(cookieToken);
      } catch {
        candidate = cookieToken;
      }
    }
  }

  const sessionKey = verifiedSessionKey(candidate);
  if (sessionKey) return sessionKey;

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
