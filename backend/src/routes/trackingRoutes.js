const express = require('express');
const router = express.Router();
const { consultarTracking } = require('../controllers/trackingController');

router.get('/:codigo', consultarTracking);
router.get('/', consultarTracking);

module.exports = router;