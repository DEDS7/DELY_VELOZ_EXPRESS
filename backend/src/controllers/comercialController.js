const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

async function listarConvenios(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, u.email, u.telefono
       FROM convenios c
       INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
       ORDER BY c.id_convenio DESC`
    );
    return res.json({ ok: true, convenios: rows });
  } catch (error) {
    next(error);
  }
}

async function crearConvenio(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      ruc,
      razon_social,
      nombre_comercial,
      categoria_tarifa = 'B',
      maneja_stock_almacen = 0,
      email,
      telefono,
      password,
    } = req.body;

    if (!razon_social || !email || !password) {
      return res.status(400).json({ ok: false, message: 'Razón social / Marca, correo y clave son obligatorios' });
    }

    const docIdentificador = ruc && String(ruc).trim() ? String(ruc).trim() : `EMP${Date.now().toString().slice(-8)}`;
    const tipoDocUser = ruc && /^\d{11}$/.test(String(ruc).trim()) ? 'RUC' : 'DNI';

    await conn.beginTransaction();
    const hash = await bcrypt.hash(password, 10);

    const [userRes] = await conn.query(
      `INSERT INTO usuarios (nombre_completo, tipo_documento, numero_documento, telefono, email, password_hash, rol)
       VALUES (?, ?, ?, ?, ?, ?, 'CONVENIO')`,
      [nombre_comercial || razon_social, tipoDocUser, docIdentificador, telefono || '951000000', email.trim().toLowerCase(), hash]
    );

    const [convRes] = await conn.query(
      `INSERT INTO convenios (id_usuario, ruc, razon_social, nombre_comercial, categoria_tarifa, maneja_stock_almacen)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        userRes.insertId,
        ruc && String(ruc).trim() ? String(ruc).trim() : null,
        razon_social.trim(),
        (nombre_comercial || razon_social).trim(),
        categoria_tarifa,
        maneja_stock_almacen ? 1 : 0,
      ]
    );

    await conn.commit();
    return res.status(201).json({ ok: true, id_convenio: convRes.insertId, message: 'Convenio registrado' });
  } catch (error) {
    await conn.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'El RUC o correo ya existe' });
    }
    next(error);
  } finally {
    conn.release();
  }
}

async function listarTarifas(req, res, next) {
  try {
    const [tarifas] = await pool.query(`SELECT * FROM tarifas_sede ORDER BY sede_destino, categoria_cliente, sector_zona`);
    return res.json({ ok: true, tarifas });
  } catch (error) {
    next(error);
  }
}

async function crearTarifa(req, res, next) {
  try {
    const { sede_destino, sector_zona, categoria_cliente = 'REGULAR', precio_flete, puntos_entrega = 10 } = req.body;
    if (!sede_destino || !sector_zona || precio_flete === undefined) {
      return res.status(400).json({ ok: false, message: 'Sede, sector y precio de flete son obligatorios' });
    }
    const [ins] = await pool.query(
      `INSERT INTO tarifas_sede (sede_destino, sector_zona, categoria_cliente, precio_flete, puntos_entrega, activo)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [sede_destino.toUpperCase(), sector_zona.trim().toUpperCase(), categoria_cliente.toUpperCase(), Number(precio_flete), Number(puntos_entrega) || 10]
    );
    return res.status(201).json({ ok: true, id_tarifa: ins.insertId, message: 'Tarifa registrada' });
  } catch (error) {
    next(error);
  }
}

async function solicitarAccesoConvenio(req, res, next) {
  try {
    const {
      ruc,
      razon_social,
      nombre_comercial,
      contacto_nombre,
      telefono,
      email,
      volumen_estimado,
      observacion,
    } = req.body;

    if (!ruc || !razon_social || !contacto_nombre || !telefono || !email) {
      return res.status(400).json({ ok: false, message: 'Completa RUC, razón social, contacto, teléfono y correo' });
    }

    const [ins] = await pool.query(
      `INSERT INTO solicitudes_convenio
       (ruc, razon_social, nombre_comercial, contacto_nombre, telefono, email, volumen_estimado, observacion)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(ruc).trim(),
        razon_social.trim(),
        (nombre_comercial || razon_social).trim(),
        contacto_nombre.trim(),
        telefono.trim(),
        email.trim().toLowerCase(),
        volumen_estimado || null,
        observacion || null,
      ]
    );

    return res.status(201).json({
      ok: true,
      id_solicitud: ins.insertId,
      message: 'Solicitud enviada. Nuestro equipo comercial validará tu RUC y te enviará tus credenciales.',
    });
  } catch (error) {
    next(error);
  }
}

async function listarSolicitudesConvenio(req, res, next) {
  try {
    const [solicitudes] = await pool.query(
      `SELECT * FROM solicitudes_convenio ORDER BY id_solicitud DESC LIMIT 100`
    );
    return res.json({ ok: true, solicitudes });
  } catch (error) {
    next(error);
  }
}

async function actualizarSolicitudConvenio(req, res, next) {
  try {
    const { id } = req.params;
    const { estado } = req.body;
    if (!['PENDIENTE', 'APROBADA', 'RECHAZADA'].includes(estado)) {
      return res.status(400).json({ ok: false, message: 'Estado inválido' });
    }
    await pool.query(`UPDATE solicitudes_convenio SET estado = ? WHERE id_solicitud = ?`, [estado, id]);
    return res.json({ ok: true, message: `Solicitud marcada como ${estado}` });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listarConvenios,
  crearConvenio,
  listarTarifas,
  crearTarifa,
  solicitarAccesoConvenio,
  listarSolicitudesConvenio,
  actualizarSolicitudConvenio,
};
