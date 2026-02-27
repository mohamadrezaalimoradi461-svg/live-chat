const { query } = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/bcrypt');

// ================ توابع اصلی ================

const findByUsernameAndPassword = async (username, password) => {
  const users = await query(
    'SELECT id, username, role, password_hash, temp_password_hash, temp_password_expires_at, must_change_password FROM users WHERE username = ?',
    [username]
  );
  
  if (users.length === 0) return null;
  
  const user = users[0];
  
  // اگه کاربر باید رمز عوض کنه و رمز موقت داره
  if (user.must_change_password && user.temp_password_hash) {
    // فقط رمز موقت رو چک کن
    const now = new Date();
    const expiresAt = new Date(user.temp_password_expires_at);
    
    if (expiresAt > now) {
      const isTempMatch = await comparePassword(password, user.temp_password_hash);
      if (isTempMatch) {
        return { ...user, mustChangePassword: true };
      }
    }
    return null; // رمز موقت اشتباه یا منقضی
  }
  
  // حالت عادی - رمز اصلی رو چک کن
  const isMatch = await comparePassword(password, user.password_hash);
  if (isMatch) return user;
  
  return null;
};

const getUserById = async (id) => {
  const users = await query(
    'SELECT id, username, role, password_hash, must_change_password FROM users WHERE id = ?',
    [id]
  );
  return users[0];
};

const getAllUsers = async () => {
  return await query('SELECT id, username, role, must_change_password FROM users');
};

// ================ توابع رمز موقت ================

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

const getUserGroups = async (userId) => {
  return await query(
    'SELECT group_id FROM group_members WHERE user_id = ?',
    [userId]
  );
};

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