const express = require('express');
const db = require('./db');

const router = express.Router();

const API_KEY = process.env.PAYMENTS_API_KEY;
const TABLE = 'orders';

router.get('/orders/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'bad id' });
  }
  try {
    const sql = 'SELECT id, total FROM ' + TABLE + ' WHERE id = $1';
    const result = await db.query(sql, [id]);
    if (result.rows.length === 0) return res.sendStatus(404);
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  }
});

module.exports = router;