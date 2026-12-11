const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

async function login(req, res, next) {
  try {
    const { email, numero_documento, password } = req.body;

    if ((!email && !numero_documento) || !password) {
      return res.status(400).json({
        ok: false,
        message: 'Ingresa correo o documento y contraseña',
      });
    }

    const [users] = await pool.query(
      `SELECT id_usuario, nombre_completo, tipo_documento, numero_documento,
              telefono, email, password_hash, rol, modalidad_flota, puntos_acumulados,
              sede_asignada, sedes_autorizadas, activo
       FROM usuarios
       WHERE (${email ? 'email = ?' : 'numero_documento = ?'})
       LIMIT 1`,
      [email ? email.trim().toLowerCase() : numero_documento.trim()]
    );

    if (users.length === 0) {
      return res.status(401).json({ ok: false, message: 'Credenciales incorrectas' });
    }

    const user = users[0];
    if (!user.activo) {
      return res.status(403).json({ ok: false, message: 'Usuario desactivado' });
    }

    const passwordOk = await bcrypt.compare(password, user.password_hash);
    if (!passwordOk) {
      return res.status(401).json({ ok: false, message: 'Credenciales incorrectas' });
    }

    const [permisos] = await pool.query(
      `SELECT modulo, puede_ver, puede_crear, puede_editar, puede_eliminar
       FROM permisos_usuario
       WHERE id_usuario = ?`,
      [user.id_usuario]
    );

    let convenio = null;
    if (user.rol === 'CONVENIO' || user.rol === 'CORPORATIVO') {
      const [convRows] = await pool.query(
        `SELECT id_convenio, ruc, razon_social, nombre_comercial, categoria_tarifa, maneja_stock_almacen
         FROM convenios
         WHERE id_usuario = ? AND activo = 1
         LIMIT 1`,
        [user.id_usuario]
      );
      convenio = convRows[0] || null;
    }

    const token = jwt.sign(
      { id_usuario: user.id_usuario, rol: user.rol },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
    );

    delete user.password_hash;

    return res.json({
      ok: true,
      token,
      user,
      permisos,
      convenio,
    });
  } catch (error) {
    next(error);
  }
}

async function registroPersona(req, res, next) {
  try {
    const { tipo_documento = 'DNI', numero_documento, nombre_completo, telefono, email, password } = req.body;
    const tiposValidos = ['DNI', 'CE', 'PASAPORTE'];
    const tipoNorm = tiposValidos.includes(String(tipo_documento).toUpperCase())
      ? String(tipo_documento).toUpperCase()
      : 'DNI';

    if (!numero_documento || !nombre_completo || !telefono || !email || !password) {
      return res.status(400).json({ ok: false, message: 'Todos los campos son obligatorios' });
    }

    const hash = await bcrypt.hash(password, 10);

    await pool.query(
      `INSERT INTO usuarios (nombre_completo, tipo_documento, numero_documento, telefono, email, password_hash, rol)
       VALUES (?, ?, ?, ?, ?, ?, 'PERSONA')`,
      [
        nombre_completo.trim(),
        tipoNorm,
        numero_documento.trim(),
        telefono.trim(),
        email.trim().toLowerCase(),
        hash,
      ]
    );

    return res.status(201).json({ ok: true, message: 'Cuenta de persona registrada correctamente' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'El DNI o correo ya está registrado' });
    }
    next(error);
  }
}

async function me(req, res, next) {
  try {
    const [permisos] = await pool.query(
      `SELECT modulo, puede_ver, puede_crear, puede_editar, puede_eliminar
       FROM permisos_usuario
       WHERE id_usuario = ?`,
      [req.user.id_usuario]
    );

    let convenio = null;
    if (req.user.rol === 'CONVENIO' || req.user.rol === 'CORPORATIVO') {
      const [convRows] = await pool.query(
        `SELECT id_convenio, ruc, razon_social, nombre_comercial, categoria_tarifa, maneja_stock_almacen
         FROM convenios
         WHERE id_usuario = ? AND activo = 1
         LIMIT 1`,
        [req.user.id_usuario]
      );
      convenio = convRows[0] || null;
    }

    return res.json({ ok: true, user: req.user, permisos, convenio });
  } catch (error) {
    next(error);
  }
}

module.exports = { login, registroPersona, me };