const express = require('express');
const router = express.Router();
const { getDni, getRuc } = require('../controllers/consultasController');

router.get('/dni/:dni', getDni);
router.get('/ruc/:ruc', getRuc);

module.exports = router;