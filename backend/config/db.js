const mysql = require('mysql2');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '123456',
  database: 'chatdb'
});

db.connect((err) => {
  if (err) {
    console.error('❌ خطا در اتصال به MySQL:', err);
  } else {
    console.log('✅ متصل به MySQL');
  }
});

// تابع کمکی برای اجرای کوئری‌ها
const query = (sql, params) => {
  return new Promise((resolve, reject) => {
    db.execute(sql, params, (err, results) => {
      if (err) reject(err);
      else resolve(results);
    });
  });
};

module.exports = { db, query };