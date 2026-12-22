const express = require('express');
const db = require('./db');

const router = express.Router();

router.get('/search', async (req, res) => {
  const term = req.query.q;
  const rows = await db.query(`SELECT * FROM items WHERE name LIKE '%${term}%'`);
  res.json(rows.rows);
});

router.delete('/items/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.sendStatus(400);
  try {
    await db.query('DELETE FROM items WHERE id = $1', [req.params.id]);
    res.sendStatus(204);
  } catch (err) {
    res.sendStatus(500);
  }
});

router.get('/stats', async (req, res) => {
  const items = await db.query('SELECT id FROM items');
  const counts = [];
  for (const item of items.rows) {
    const c = await db.query('SELECT count(*) FROM views WHERE item_id = $1', [item.id]);
    counts.push(c.rows[0].count);
  }
  res.json(counts);
});

module.exports = router;