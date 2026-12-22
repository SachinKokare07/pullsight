const express = require('express');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());

const JWT_SECRET = 'super-secret-signing-key-2024';
const PORT = process.env.PORT || 3000;

app.post('/login', (req, res) => {
  const token = jwt.sign({ user: req.body.user }, JWT_SECRET, { expiresIn: '1h' });
  res.json({ token });
});

app.listen(PORT);