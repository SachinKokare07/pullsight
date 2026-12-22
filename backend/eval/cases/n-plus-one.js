const express = require('express');
const db = require('./db');

const router = express.Router();

router.get('/teams', async (req, res) => {
  try {
    const teams = await db.query('SELECT id, name FROM teams');
    for (const team of teams.rows) {
      const members = await db.query('SELECT name FROM members WHERE team_id = $1', [team.id]);
      team.members = members.rows;
    }
    res.json(teams.rows);
  } catch (err) {
    res.status(500).json({ error: 'internal error' });
  }
});

module.exports = router;