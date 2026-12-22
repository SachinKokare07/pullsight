const express = require('express');
const db = require('./db');

const router = express.Router();

router.get('/products', async (req, res) => {
  try {
    const limit = req.query.limit;
    const category = req.query.category;
    const result = await db.query(
      'SELECT id, name, price FROM products WHERE category = $1 LIMIT $2',
      [category, limit]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'internal error' });
  }
});

module.exports = router;