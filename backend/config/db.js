const mysql = require('mysql2/promise');

let pool;
let isConnected = false;

const connectDB = async () => {
  try {
    const host = process.env.MYSQL_HOST || '127.0.0.1';
    const port = Number(process.env.MYSQL_PORT || 3306);
    const user = process.env.MYSQL_USER || 'root';
    const password = process.env.MYSQL_PASSWORD || '';
    const database = process.env.MYSQL_DATABASE || 'kesari_brigade';

    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || 10),
      waitForConnections: true,
      queueLimit: 0,
    });

    const connection = await pool.getConnection();
    connection.release();
    isConnected = true;

    console.log(`MySQL Connected: ${host}:${port}`);
  } catch (error) {
    console.error(`Error connecting to MySQL: ${error.message}`);
    console.warn('MySQL connection failed. Continuing in fallback mode so the app can still serve mocked/public APIs.');
    isConnected = false;
  }
};

const isMongoConnected = () => isConnected;

const query = async (sql, params = []) => {
  if (!pool) {
    throw new Error('MySQL pool is not initialized');
  }

  const [rows] = await pool.execute(sql, params);
  return rows;
};

const endDB = async () => {
  if (pool) {
    await pool.end();
  }
};

module.exports = connectDB;
module.exports.isMongoConnected = isMongoConnected;
module.exports.query = query;
module.exports.endDB = endDB;
