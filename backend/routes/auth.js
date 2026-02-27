const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { 
  findByUsernameAndPassword, 
  getUserGroups,
  getUserById,
  changePassword
} = require('../models/user');
const { authenticateToken } = require('../middleware/auth');
const { comparePassword } = require('../utils/bcrypt');
const { JWT_SECRET } = require('../config/jwt');

// ================ لاگین ================
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  
  try {
    const user = await findByUsernameAndPassword(username, password);
    
    if (!user) {
      return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است' });
    }
    
    const groups = await getUserGroups(user.id);
    
    const tokenPayload = {
      id: user.id,
      username: user.username,
      role: user.role
    };
    
    const expiresIn = user.mustChangePassword ? '15m' : '24h';
    
    if (user.mustChangePassword) {
      tokenPayload.mustChangePassword = true;
    }
    
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn });
    
    res.json({
      token,
      expiresIn,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        groups: groups.map(g => g.group_id),
        mustChangePassword: user.mustChangePassword || false
      }
    });
    
  } catch (err) {
    console.error('❌ خطا در ورود:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

// ================ تغییر رمز ================
router.post('/change-password', authenticateToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  
  if (!newPassword || newPassword.length < 4) {
    return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۴ کاراکتر باشد' });
  }
  
  try {
    const user = await getUserById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ error: 'کاربر یافت نشد' });
    }
    
    // اگه کاربر باید رمز عوض کنه (با رمز موقت وارد شده)، نیازی به چک رمز فعلی نیست
    if (!req.user.mustChangePassword) {
      // چک رمز فعلی
      const isValid = await comparePassword(currentPassword, user.password_hash);
      if (!isValid) {
        return res.status(401).json({ error: 'رمز عبور فعلی اشتباه است' });
      }
    }
    
    // تغییر رمز
    await changePassword(req.user.id, newPassword);
    
    // ساخت توکن جدید
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    res.json({
      success: true,
      token,
      message: '✅ رمز عبور با موفقیت تغییر کرد'
    });
    
  } catch (err) {
    console.error('❌ خطا در تغییر رمز:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

module.exports = router;