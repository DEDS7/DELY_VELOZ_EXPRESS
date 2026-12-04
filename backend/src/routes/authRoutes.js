const express = require('express');
const router = express.Router();
const { login, registroPersona, me } = require('../controllers/authController');
const { verifyToken } = require('../middlewares/auth');

router.post('/login', login);
router.post('/registro-persona', registroPersona);
router.get('/me', verifyToken, me);

module.exports = router;