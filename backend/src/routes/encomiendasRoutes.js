const express = require('express');
const router = express.Router();
const {
  listarEncomiendas,
  crearEncomienda,
  confirmarEncomiendaAgencia,
  reprogramarEncomienda,
  cargaMasivaCsv,
  anularEncomienda,
  escanearEtapa,
  listarInventario,
  registrarLoteInventario,
  listarValijas,
  crearValija,
  verificarItemValija,
  obtenerReporteConvenio,
} = require('../controllers/encomiendasController');
const { verifyToken } = require('../middlewares/auth');

router.get('/', verifyToken, listarEncomiendas);
router.post('/', verifyToken, crearEncomienda);
router.put('/:id/confirmar', verifyToken, confirmarEncomiendaAgencia);
router.put('/:id/reprogramar', verifyToken, reprogramarEncomienda);
router.post('/carga-masiva', verifyToken, cargaMasivaCsv);
router.put('/:id/anular', verifyToken, anularEncomienda);
router.post('/escanear', verifyToken, escanearEtapa);
router.get('/inventario', verifyToken, listarInventario);
router.post('/inventario/lote', verifyToken, registrarLoteInventario);
router.get('/valijas', verifyToken, listarValijas);
router.post('/valijas', verifyToken, crearValija);
router.post('/valijas/:id/verificar', verifyToken, verificarItemValija);
router.get('/reporte-convenio', verifyToken, obtenerReporteConvenio);

module.exports = router;
