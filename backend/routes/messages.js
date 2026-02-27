const express = require('express');
const router = express.Router();
const { getMessagesByGroupId } = require('../models/message');
const { authenticateToken } = require('../middleware/auth');

router.get('/:groupId', authenticateToken, async (req, res) => {
  try {
    const messages = await getMessagesByGroupId(req.params.groupId);
    res.json(messages);
  } catch (err) {
    console.error('❌ خطا در دریافت پیام‌ها:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

module.exports = router;
