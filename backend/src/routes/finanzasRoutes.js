const express = require('express');
const router = express.Router();
const {
  resumenCaja,
  registrarMovimientoCaja,
  calcularLiquidacionMotorizado,
  listarGastos,
  aprobarRechazarGasto,
  listarBonosClima,
  actualizarBonoClima,
} = require('../controllers/finanzasController');
const { verifyToken, requirePermission } = require('../middlewares/auth');

router.get('/caja', verifyToken, requirePermission('FINANZAS', 'puede_ver'), resumenCaja);
router.post('/caja', verifyToken, requirePermission('FINANZAS', 'puede_crear'), registrarMovimientoCaja);
router.post('/liquidar-motorizado', verifyToken, requirePermission('FINANZAS', 'puede_crear'), calcularLiquidacionMotorizado);

router.get('/gastos', verifyToken, requirePermission('FINANZAS', 'puede_ver'), listarGastos);
router.patch('/gastos/:id', verifyToken, requirePermission('FINANZAS', 'puede_editar'), aprobarRechazarGasto);

router.get('/bonos-clima', verifyToken, requirePermission('FINANZAS', 'puede_ver'), listarBonosClima);
router.put('/bonos-clima/:sede', verifyToken, requirePermission('FINANZAS', 'puede_editar'), actualizarBonoClima);

module.exports = router;
