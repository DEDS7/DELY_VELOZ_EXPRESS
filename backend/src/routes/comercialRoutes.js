const express = require('express');
const router = express.Router();
const {
  listarConvenios,
  crearConvenio,
  listarTarifas,
  crearTarifa,
  solicitarAccesoConvenio,
  listarSolicitudesConvenio,
  actualizarSolicitudConvenio,
} = require('../controllers/comercialController');
const { verifyToken, requirePermission } = require('../middlewares/auth');

router.post('/solicitudes', solicitarAccesoConvenio);
router.get('/solicitudes', verifyToken, requirePermission('COMERCIAL', 'puede_ver'), listarSolicitudesConvenio);
router.patch('/solicitudes/:id', verifyToken, requirePermission('COMERCIAL', 'puede_editar'), actualizarSolicitudConvenio);

router.get('/convenios', verifyToken, requirePermission('COMERCIAL', 'puede_ver'), listarConvenios);
router.post('/convenios', verifyToken, requirePermission('COMERCIAL', 'puede_crear'), crearConvenio);
router.get('/tarifas', verifyToken, listarTarifas);
router.post('/tarifas', verifyToken, requirePermission('COMERCIAL', 'puede_crear'), crearTarifa);

module.exports = router;
