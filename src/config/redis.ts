import { Redis, RedisOptions } from "ioredis";

// Base Redis configuration
export const redisOptions: RedisOptions = {
  host: process.env.REDIS_HOST || "127.0.0.1", // Use IP address instead of hostname
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
  connectTimeout: 10000, // Increased timeout to 10s
  enableOfflineQueue: true, // Enable queue for better recovery
  retryStrategy: (times: number) => {
    const delay = Math.min(times * 200, 2000);
    if (times > 3) {
      console.warn("Redis connection failed - some features will be disabled");
      return null; // stop retrying after 3 attempts
    }
    console.log(`Retrying Redis connection in ${delay}ms...`);
    return delay;
  },
  reconnectOnError: (err) => {
    const targetError = "READONLY";
    if (err.message.includes(targetError)) {
      return true; // reconnect for READONLY error
    }
    return false;
  },
};

// Create Redis connection with proper error handling and fallback
const createRedisConnection = () => {
  try {
    console.log(
      "Attempting Redis connection to:",
      redisOptions.host,
      redisOptions.port
    );
    const connection = new Redis({
      ...redisOptions,
      lazyConnect: true, // Don't connect immediately
    });

    // Connection event handlers
    connection.on("error", (err) => {
      console.warn("Redis connection error:", err.message);
    });

    connection.on("connect", () => {
      console.log("Redis connected successfully");
    });

    connection.on("ready", () => {
      console.log("Redis client is ready");
    });

    connection.on("close", () => {
      console.log("Redis connection closed");
    });

    connection.on("reconnecting", () => {
      console.log("Redis client reconnecting...");
    });

    return connection;
  } catch (err) {
    console.warn("Failed to initialize Redis:", err);
    return null;
  }
};

// Create and test the connection
let redisClient: Redis | null = null;
try {
  redisClient = createRedisConnection();
  // Test connection on startup
  if (redisClient) {
    redisClient
      .ping()
      .then(() => {
        console.log("Redis connection test successful");
      })
      .catch((err) => {
        console.warn("Redis connection test failed:", err.message);
      });
  }
} catch (err) {
  console.error("Failed to create Redis client:", err);
}

export const redisConnection = redisClient;

// Helper to check if Redis is available
export const isRedisAvailable = async (): Promise<boolean> => {
  if (!redisConnection) return false;
  try {
    await redisConnection.ping();
    return true;
  } catch (err) {
    return false;
  }
};
