const express = require('express');
const router = express.Router();
const {
  listarUsuarios,
  crearUsuario,
  actualizarPermisosUsuario,
  toggleEstadoUsuario,
  listarRoles,
  crearRol,
} = require('../controllers/usuariosController');
const { verifyToken, requirePermission } = require('../middlewares/auth');

router.get('/roles', verifyToken, requirePermission('SEGURIDAD', 'puede_ver'), listarRoles);
router.post('/roles', verifyToken, requirePermission('SEGURIDAD', 'puede_crear'), crearRol);

router.get('/', verifyToken, requirePermission('SEGURIDAD', 'puede_ver'), listarUsuarios);
router.post('/', verifyToken, requirePermission('SEGURIDAD', 'puede_crear'), crearUsuario);
router.put('/:id/permisos', verifyToken, requirePermission('SEGURIDAD', 'puede_editar'), actualizarPermisosUsuario);
router.patch('/:id/estado', verifyToken, requirePermission('SEGURIDAD', 'puede_editar'), toggleEstadoUsuario);

module.exports = router;
