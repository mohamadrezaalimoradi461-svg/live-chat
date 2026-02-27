const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { query } = require('../config/db');
const { hashPassword } = require('../utils/bcrypt');
const userModel = require('../models/user');

// ================ دریافت لیست کاربران ================
router.get('/', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'دسترسی غیرمجاز' });
  }
  
  try {
    let users;
    if (req.user.role === 'super_admin') {
      users = await query('SELECT id, username, role, must_change_password FROM users');
    } else {
      users = await query('SELECT id, username, role, must_change_password FROM users WHERE role = "user"');
    }
    res.json(users);
  } catch (err) {
    console.error('❌ خطا در دریافت کاربران:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

// ================ ساخت کاربر جدید (بدون رمز - با رمز موقت) ================
router.post('/', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'دسترسی غیرمجاز' });
  }
  
  const { username, role, groups } = req.body;
  
  if (!username) {
    return res.status(400).json({ error: 'نام کاربری الزامی است' });
  }
  
  try {
    // چک کردن تکراری نبودن نام کاربری
    const existing = await query('SELECT id FROM users WHERE username = ?', [username]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'این نام کاربری قبلاً ثبت شده است' });
    }
    
    let finalRole = role || 'user';
    
    if (req.user.role === 'admin' && finalRole !== 'user') {
      return res.status(403).json({ error: 'ادمین فقط می‌تواند کاربر عادی بسازد' });
    }
    
    // درج کاربر جدید (بدون رمز)
    const result = await query(
      'INSERT INTO users (username, role) VALUES (?, ?)',
      [username, finalRole]
    );
    
    const userId = result.insertId;
    
    // اضافه کردن به گروه‌ها
    if (groups && groups.length > 0) {
      for (const groupId of groups) {
        await query(
          'INSERT INTO group_members (user_id, group_id) VALUES (?, ?)',
          [userId, groupId]
        );
      }
    }
    
    // تولید رمز موقت
    const tempPassword = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedTemp = await hashPassword(tempPassword);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1);
    
    await query(
      'UPDATE users SET temp_password_hash = ?, temp_password_expires_at = ?, must_change_password = true WHERE id = ?',
      [hashedTemp, expiresAt, userId]
    );
    
    res.json({ 
      success: true, 
      message: '✅ کاربر با موفقیت ساخته شد',
      tempPassword,
      expiresAt,
      user: { id: userId, username, role: finalRole }
    });
    
  } catch (err) {
    console.error('❌ خطا در ساخت کاربر:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

// ================ صدور رمز موقت ================
router.post('/:userId/temp-password', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'دسترسی غیرمجاز' });
  }
  
  try {
    // چک کردن وجود کاربر
    const targetUser = await query('SELECT id, role FROM users WHERE id = ?', [req.params.userId]);
    
    if (targetUser.length === 0) {
      return res.status(404).json({ error: 'کاربر یافت نشد' });
    }
    
    // اگه کاربر فعلی ادمینه، فقط می‌تونه برای کاربران عادی رمز موقت بده
    if (req.user.role === 'admin' && targetUser[0].role !== 'user') {
      return res.status(403).json({ error: 'ادمین فقط می‌تواند برای کاربران عادی رمز موقت صادر کند' });
    }
    
    // تولید رمز ۶ رقمی
    const tempPassword = Math.floor(100000 + Math.random() * 900000).toString();
    
    // ذخیره در دیتابیس
    const { expiresAt } = await userModel.setTempPassword(req.params.userId, tempPassword);
    
    res.json({
      success: true,
      tempPassword,
      expiresAt,
      message: '✅ رمز موقت صادر شد'
    });
    
  } catch (err) {
    console.error('❌ خطا در صدور رمز موقت:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

// ================ دریافت گروه‌های یک کاربر ================
router.get('/:userId/groups', authenticateToken, async (req, res) => {
  try {
    const groups = await userModel.getUserGroupsWithNames(req.params.userId);
    res.json(groups);
  } catch (err) {
    console.error('❌ خطا در دریافت گروه‌های کاربر:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

// ================ حذف کاربر ================
router.delete('/:userId', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'فقط سوپر ادمین می‌تواند کاربر را حذف کند' });
  }
  
  try {
    await query('DELETE FROM users WHERE id = ?', [req.params.userId]);
    res.json({ success: true, message: '✅ کاربر حذف شد' });
  } catch (err) {
    console.error('❌ خطا در حذف کاربر:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

module.exports = router;