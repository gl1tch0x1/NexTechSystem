import { MongoClient, Db, Collection, ServerApiVersion, Document } from 'mongodb';
import { ENV } from './env.js';

export interface MongoStatus {
  connected: boolean;
  connecting: boolean;
  dbName: string;
  cluster: string;
  lastConnectedAt: string | null;
  lastError: string | null;
  totalCollections: number;
}

class MongoDbManager {
  private static instance: MongoDbManager;
  private client: MongoClient | null = null;
  private db: Db | null = null;
  private isConnecting: boolean = false;
  private connected: boolean = false;
  private lastError: string | null = null;
  private lastConnectedAt: string | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;

  private constructor() {}

  public static getInstance(): MongoDbManager {
    if (!MongoDbManager.instance) {
      MongoDbManager.instance = new MongoDbManager();
    }
    return MongoDbManager.instance;
  }

  public async connect(): Promise<boolean> {
    if (this.connected && this.client && this.db) return true;
    if (this.isConnecting) return false;

    const uri = ENV.MONGODB_URI;
    if (!uri) {
      this.lastError = 'MONGODB_URI environment variable is not defined.';
      console.warn('⚠️ [MongoDB] MONGODB_URI is not set. Operating in local-resilient storage mode.');
      console.warn('⚠️ [MongoDB] Set MONGODB_URI in your deployment environment variables.');
      return false;
    }
    
    console.log('🔄 [MongoDB] MONGODB_URI is configured (length:', uri.length, ')');
    console.log('🔄 [MongoDB] MONGODB_DB_NAME:', ENV.MONGODB_DB_NAME || '(default: nextech_ecommerce)');
    console.log('🔄 [MongoDB] ENABLE_MONGODB:', ENV.ENABLE_MONGODB);

    this.isConnecting = true;
    try {
      let parsedUri: URL;
      try {
        parsedUri = new URL(uri);
      } catch {
        throw new Error('MONGODB_URI is malformed. Use a valid mongodb:// or mongodb+srv:// connection string.');
      }
      if (!/^mongodb(?:\+srv)?:$/i.test(parsedUri.protocol)) {
        throw new Error('MONGODB_URI must use mongodb:// or mongodb+srv://.');
      }
      console.log('🔄 [MongoDB] Initializing enterprise connection to MongoDB Atlas...');
      const isSrv = uri.startsWith('mongodb+srv://');
      const clientOptions: any = {
        serverApi: {
          version: ServerApiVersion.v1,
          strict: false,
          deprecationErrors: false,
        },
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 20000,
        maxPoolSize: 50,
        minPoolSize: 5,
        retryWrites: true,
        w: 'majority',
      };
      // Enable TLS only for SRV (Atlas) connections; local MongoDB runs without TLS
      if (isSrv) {
        clientOptions.tls = true;
        clientOptions.tlsAllowInvalidCertificates = false;
      }
      this.client = new MongoClient(uri, clientOptions);

      await this.client.connect();
      const dbName = ENV.MONGODB_DB_NAME || 'nextech_ecommerce';
      this.db = this.client.db(dbName);

      // Verify connection with ping
      await this.db.command({ ping: 1 });
      await this.deduplicateProductIds();
      await this.ensurePerformanceIndexes();
      this.connected = true;
      this.lastConnectedAt = new Date().toISOString();
      this.lastError = null;
      console.log(`✅ [MongoDB] Connected successfully to MongoDB Atlas database "${dbName}"!`);

      // Clear reconnect timer if any
      if (this.reconnectTimer) {
        clearInterval(this.reconnectTimer);
        this.reconnectTimer = null;
      }

      return true;
    } catch (err: any) {
      this.connected = false;
      this.lastError = err?.message || String(err);
      console.warn('⚠️ [MongoDB Notice] Could not connect to MongoDB Atlas cluster:', this.lastError);
      console.warn('💡 [MongoDB Tip] Ensure your public IP is added to the MongoDB Atlas Network Access allowlist (or 0.0.0.0/0). Local-resilient storage is active with zero downtime.');
      
      // Schedule background reconnect attempts every 60s
      this.scheduleReconnect();
      return false;
    } finally {
      this.isConnecting = false;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setInterval(async () => {
      if (!this.connected && !this.isConnecting) {
        console.log('🔄 [MongoDB] Attempting background reconnection to MongoDB Atlas...');
        await this.connect();
      }
    }, 60000);
    // Don't keep event loop alive solely for reconnection timer
    if (this.reconnectTimer.unref) {
      this.reconnectTimer.unref();
    }
  }

  public isConnected(): boolean {
    return this.connected && this.db !== null;
  }

  /**
   * Lookup indexes for the hot catalogue paths. Without these, slug/SKU
   * lookups and filtered list queries degrade to full collection scans
   * against Atlas on every request (product detail alone issued 3+
   * sequential scans). createIndex is idempotent, so this is cheap to
   * run on every connect.
   */
  private async ensurePerformanceIndexes(): Promise<void> {
    if (!this.db) return;
    const specs: Array<{ collection: string; keys: Record<string, 1 | -1> }> = [
      { collection: 'products', keys: { slug: 1 } },
      { collection: 'products', keys: { sku: 1 } },
      { collection: 'products', keys: { categoryId: 1 } },
      { collection: 'products', keys: { brandId: 1 } },
      { collection: 'products', keys: { isActive: 1, approvalStatus: 1 } },
      { collection: 'products', keys: { resellerId: 1 } },
      { collection: 'categories', keys: { slug: 1 } },
      { collection: 'brands', keys: { slug: 1 } },
      { collection: 'users', keys: { email: 1 } },
      { collection: 'orders', keys: { userId: 1 } },
      { collection: 'reviews', keys: { productId: 1 } },
    ];
    const results = await Promise.allSettled(
      specs.map(({ collection, keys }) => this.db!.collection(collection).createIndex(keys))
    );
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed > 0) {
      console.warn(`[MongoDB] Performance index setup: ${failed} of ${specs.length} indexes failed to create.`);
    }
  }

  private async deduplicateProductIds(): Promise<void> {
    if (!this.db) return;
    try {
      const products = this.db.collection('products');
      const duplicates = await products.aggregate([
        { $match: { id: { $type: 'string', $ne: '' } } },
        {
          $group: {
            _id: '$id',
            ids: { $push: '$_id' },
            count: { $sum: 1 },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ]).toArray();

      for (const duplicate of duplicates) {
        const objectIds = Array.isArray(duplicate.ids) ? duplicate.ids : [];
        if (objectIds.length > 1) {
          await products.deleteMany({
            _id: { $in: objectIds.slice(1) },
          });
        }
      }

      await products.createIndex({ id: 1 }, { unique: true, sparse: true });
    } catch (err: any) {
      this.lastError = err?.message || 'Failed to enforce unique product IDs.';
      console.warn('[MongoDB] Product duplicate cleanup notice:', this.lastError);
    }
  }

  public getDb(): Db | null {
    return this.db;
  }

  public getCollection<T extends Document = any>(name: string): Collection<T> | null {
    if (!this.isConnected() || !this.db) return null;
    return this.db.collection<T>(name);
  }

  public async getStatus(): Promise<MongoStatus> {
    let totalCollections = 0;
    if (this.isConnected() && this.db) {
      try {
        const collections = await this.db.listCollections().toArray();
        totalCollections = collections.length;
      } catch (e) {
        // ignore
      }
    }
    return {
      connected: this.connected,
      connecting: this.isConnecting,
      dbName: ENV.MONGODB_DB_NAME || (this.db?.databaseName ?? ''),
      cluster: ENV.MONGODB_URI ? (ENV.MONGODB_URI.split('@')[1] || '').split('/')[0] : '',
      lastConnectedAt: this.lastConnectedAt,
      lastError: this.lastError,
      totalCollections,
    };
  }

  public async close(): Promise<void> {
    if (this.reconnectTimer) {
      clearInterval(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.client) {
      await this.client.close();
      this.connected = false;
      this.client = null;
      this.db = null;
      console.log('🔒 [MongoDB] Connection closed.');
    }
  }
}

export const mongoDb = MongoDbManager.getInstance();
