const { query } = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/bcrypt');

// ================ توابع اصلی ================

/**
 * پیدا کردن کاربر با نام کاربری و رمز عبور
 * پشتیبانی از رمز اصلی و رمز موقت
 */
const findByUsernameAndPassword = async (username, password) => {
  const users = await query(
    'SELECT id, username, role, password_hash, temp_password_hash, temp_password_expires_at, must_change_password FROM users WHERE username = ?',
    [username]
  );
  
  if (users.length === 0) return null;
  
  const user = users[0];
  
  // اگه کاربر باید رمز عوض کنه و رمز موقت داره
  if (user.must_change_password && user.temp_password_hash) {
    // چک کردن رمز موقت
    const now = new Date();
    const expiresAt = new Date(user.temp_password_expires_at);
    
    if (expiresAt > now) {
      const isTempMatch = await comparePassword(password, user.temp_password_hash);
      if (isTempMatch) {
        return {
          id: user.id,
          username: user.username,
          role: user.role,
          mustChangePassword: true
        };
      }
    }
    return null; // رمز موقت اشتباه یا منقضی
  }
  
  // حالت عادی - رمز اصلی رو چک کن
  if (user.password_hash) {
    const isMatch = await comparePassword(password, user.password_hash);
    if (isMatch) {
      return {
        id: user.id,
        username: user.username,
        role: user.role,
        mustChangePassword: false
      };
    }
  }
  
  return null;
};

/**
 * دریافت اطلاعات کاربر با آیدی
 */
const getUserById = async (id) => {
  const users = await query(
    'SELECT id, username, role, password_hash, must_change_password FROM users WHERE id = ?',
    [id]
  );
  return users[0];
};

/**
 * دریافت لیست همه کاربران
 */
const getAllUsers = async () => {
  return await query('SELECT id, username, role, must_change_password FROM users');
};

// ================ توابع رمز موقت ================

/**
 * تنظیم رمز موقت برای کاربر
 */
const setTempPassword = async (userId, tempPassword, expiresInHours = 1) => {
  const hashedTemp = await hashPassword(tempPassword);
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + expiresInHours);
  
  await query(
    `UPDATE users 
     SET temp_password_hash = ?, 
         temp_password_expires_at = ?, 
         must_change_password = true 
     WHERE id = ?`,
    [hashedTemp, expiresAt, userId]
  );
  
  return { tempPassword, expiresAt };
};

/**
 * پاک کردن رمز موقت کاربر
 */
const clearTempPassword = async (userId) => {
  await query(
    `UPDATE users 
     SET temp_password_hash = NULL, 
         temp_password_expires_at = NULL, 
         must_change_password = false 
     WHERE id = ?`,
    [userId]
  );
};

/**
 * بررسی اعتبار رمز موقت
 */
const checkTempPassword = async (userId, tempPassword) => {
  const users = await query(
    'SELECT temp_password_hash, temp_password_expires_at FROM users WHERE id = ?',
    [userId]
  );
  
  if (users.length === 0) return false;
  
  const user = users[0];
  if (!user.temp_password_hash) return false;
  
  const now = new Date();
  const expiresAt = new Date(user.temp_password_expires_at);
  if (expiresAt <= now) return false;
  
  return await comparePassword(tempPassword, user.temp_password_hash);
};

// ================ توابع تغییر رمز ================

/**
 * تغییر رمز اصلی کاربر
 */
const changePassword = async (userId, newPassword) => {
  const hashedPassword = await hashPassword(newPassword);
  
  await query(
    `UPDATE users 
     SET password_hash = ?,
         temp_password_hash = NULL,
         temp_password_expires_at = NULL,
         must_change_password = false
     WHERE id = ?`,
    [hashedPassword, userId]
  );
};

// ================ توابع گروه‌ها ================

/**
 * دریافت گروه‌های کاربر (فقط آیدی)
 */
const getUserGroups = async (userId) => {
  return await query(
    'SELECT group_id FROM group_members WHERE user_id = ?',
    [userId]
  );
};

/**
 * دریافت گروه‌های کاربر با نام گروه‌ها
 */
const getUserGroupsWithNames = async (userId) => {
  return await query(
    `SELECT g.id, g.name 
     FROM group_members gm
     JOIN \`groups\` g ON gm.group_id = g.id
     WHERE gm.user_id = ?`,
    [userId]
  );
};

module.exports = {
  findByUsernameAndPassword,
  getUserById,
  getAllUsers,
  setTempPassword,
  clearTempPassword,
  checkTempPassword,
  changePassword,
  getUserGroups,
  getUserGroupsWithNames
};