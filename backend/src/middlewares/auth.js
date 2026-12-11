const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ ok: false, message: 'Token no proporcionado' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [rows] = await pool.query(
      `SELECT id_usuario, nombre_completo, telefono, email, rol, modalidad_flota, sede_asignada, sedes_autorizadas, activo
       FROM usuarios
       WHERE id_usuario = ? AND activo = 1
       LIMIT 1`,
      [decoded.id_usuario]
    );

    if (rows.length === 0) {
      return res.status(401).json({ ok: false, message: 'Usuario inactivo o inexistente' });
    }

    req.user = rows[0];
    next();
  } catch (error) {
    return res.status(401).json({ ok: false, message: 'Token inválido o expirado' });
  }
}

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, message: 'No autenticado' });
    }
    if (req.user.rol === 'SUPERADMIN' || allowedRoles.includes(req.user.rol)) {
      return next();
    }
    return res.status(403).json({ ok: false, message: 'No tienes permisos para este recurso' });
  };
}

function requirePermission(modulo, accion = 'puede_ver') {
  const validActions = ['puede_ver', 'puede_crear', 'puede_editar', 'puede_eliminar'];
  const col = validActions.includes(accion) ? accion : 'puede_ver';

  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ ok: false, message: 'No autenticado' });
      }
      if (req.user.rol === 'SUPERADMIN') {
        return next();
      }

      const [rows] = await pool.query(
        `SELECT ${col} AS permitido
         FROM permisos_usuario
         WHERE id_usuario = ? AND modulo = ?
         LIMIT 1`,
        [req.user.id_usuario, modulo]
      );

      if (rows.length === 0 || Number(rows[0].permitido) !== 1) {
        return res.status(403).json({
          ok: false,
          message: `Permiso denegado en módulo ${modulo} (${col})`,
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { verifyToken, requireRoles, requirePermission };