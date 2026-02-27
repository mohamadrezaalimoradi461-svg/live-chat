const { query } = require('../config/db');

const getMessagesByGroupId = async (groupId) => {
  return await query(
    `SELECT m.*, u.username as sender,
     DATE_FORMAT(m.created_at, '%H:%i') as time
     FROM messages m
     JOIN users u ON m.user_id = u.id
     WHERE m.group_id = ?
     ORDER BY m.created_at ASC
     LIMIT 50`,
    [groupId]
  );
};

const createMessage = async (userId, groupId, text) => {
  const result = await query(
    'INSERT INTO messages (user_id, group_id, message) VALUES (?, ?, ?)',
    [userId, groupId, text]
  );
  return result.insertId;
};

const createSticker = async (userId, groupId, sticker) => {
  const result = await query(
    'INSERT INTO messages (user_id, group_id, message, message_type) VALUES (?, ?, ?, ?)',
    [userId, groupId, `[استیکر] ${sticker}`, 'sticker']
  );
  return result.insertId;
};

module.exports = { getMessagesByGroupId, createMessage, createSticker };
