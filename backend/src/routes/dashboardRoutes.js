const express = require('express');
const router = express.Router();
const { getResumen } = require('../controllers/dashboardController');
const { verifyToken } = require('../middlewares/auth');

router.get('/resumen', verifyToken, getResumen);

module.exports = router;