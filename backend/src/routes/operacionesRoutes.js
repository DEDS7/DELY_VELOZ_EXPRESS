const express = require('express');
const router = express.Router();
const {
  uploadEvidencias,
  uploadGasto,
  asignarRuta,
  asignarMasivo,
  ajustarRutaCaliente,
  listarRutas,
  miRuta,
  miHistorialMovil,
  miResumenMovil,
  registrarGastoMovil,
  actualizarGps,
  registrarLlamada,
  cerrarPedidoCampo,
  obtenerHistorialPedido,
  cambiarEstadoPedido,
  streamEventos,
} = require('../controllers/operacionesController');
const { verifyToken } = require('../middlewares/auth');

router.get('/eventos', streamEventos);
router.get('/rutas', verifyToken, listarRutas);
router.get('/pedido-historial/:id_encomienda', verifyToken, obtenerHistorialPedido);
router.post('/cambiar-estado', verifyToken, cambiarEstadoPedido);
router.post('/asignar', verifyToken, asignarRuta);
router.post('/asignar-masivo', verifyToken, asignarMasivo);
router.post('/ajustar-ruta', verifyToken, ajustarRutaCaliente);
router.get('/mi-ruta', verifyToken, miRuta);
router.get('/mi-historial', verifyToken, miHistorialMovil);
router.get('/mi-resumen', verifyToken, miResumenMovil);
router.post('/gasto', verifyToken, uploadGasto, registrarGastoMovil);
router.post('/gps', verifyToken, actualizarGps);
router.post('/llamada', verifyToken, registrarLlamada);
router.post('/cerrar-pedido', verifyToken, uploadEvidencias, cerrarPedidoCampo);

module.exports = router;
