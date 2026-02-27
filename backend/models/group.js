const { query } = require('../config/db');

const getAllGroups = async () => {
  return await query(
    'SELECT g.*, COUNT(gm.user_id) as members FROM `groups` g LEFT JOIN group_members gm ON g.id = gm.group_id GROUP BY g.id'
  );
};

const createGroup = async (name, createdBy) => {
  const result = await query(
    'INSERT INTO `groups` (name, created_by) VALUES (?, ?)',
    [name, createdBy]
  );
  return {
    id: result.insertId,
    name,
    members: 0,
    icon: 'fa-users'
  };
};

module.exports = { getAllGroups, createGroup };
