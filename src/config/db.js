
const { Pool } = require("pg");

const databaseMode = process.env.DB_DRIVER || "local";

const poolConfig =
    databaseMode === "neon"
        ? {
              connectionString: process.env.DATABASE_URL,
              ssl: {
                  rejectUnauthorized: false,
              },
          }
        : {
              user: process.env.DB_USER,
              host: process.env.DB_HOST,
              database: process.env.DB_NAME,
              password: process.env.DB_PASSWORD,
              port: Number(process.env.DB_PORT) || 5432,
          };

if (databaseMode === "neon" && !process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL belum diatur pada file .env");
}

const pool = new Pool(poolConfig);

pool.on("connect", () => {
    console.log(`PostgreSQL ${databaseMode} connected successfully`);
});

pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL error:", err);
});

module.exports = pool;