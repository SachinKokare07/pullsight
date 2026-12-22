const express = require('express');
const db = require('./db');

const router = express.Router();

router.post('/comments', async (req, res) => {
  const { postId, text } = req.body;
  if (!Number.isInteger(postId) || typeof text !== 'string' || text.length === 0 || text.length > 500) {
    return res.status(400).json({ error: 'invalid input' });
  }
  try {
    await db.query('INSERT INTO comments (post_id, body) VALUES ($1, $2)', [postId, text]);
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  }
});

const statuses = ['open', 'closed'];
const labels = [];
for (const s of statuses) {
  labels.push(s.toUpperCase());
}

module.exports = router;