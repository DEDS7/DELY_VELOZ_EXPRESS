const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

async function listarUsuarios(req, res, next) {
  try {
    const [usuarios] = await pool.query(
      `SELECT id_usuario, nombre_completo, tipo_documento, numero_documento,
              telefono, email, rol, modalidad_flota, sueldo_base, puntos_acumulados,
              sede_asignada, sedes_autorizadas, activo, creado_en
       FROM usuarios
       ORDER BY id_usuario DESC`
    );

    const [permisos] = await pool.query(`SELECT * FROM permisos_usuario`);
    const permMap = {};
    for (const p of permisos) {
      if (!permMap[p.id_usuario]) permMap[p.id_usuario] = [];
      permMap[p.id_usuario].push(p);
    }

    const enriched = usuarios.map((u) => ({
      ...u,
      permisos: permMap[u.id_usuario] || [],
    }));

    return res.json({ ok: true, usuarios: enriched });
  } catch (error) {
    next(error);
  }
}

async function crearUsuario(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      nombre_completo,
      tipo_documento = 'DNI',
      numero_documento,
      telefono,
      email,
      password,
      rol,
      modalidad_flota = 'NO_APLICA',
      sueldo_base = 0,
      sede_asignada = 'JULIACA',
      sedes_autorizadas = 'JULIACA',
      permisos = [],
    } = req.body;

    if (!nombre_completo || !numero_documento || !telefono || !password || !rol) {
      return res.status(400).json({ ok: false, message: 'Faltan campos obligatorios' });
    }

    await conn.beginTransaction();
    const hash = await bcrypt.hash(password, 10);

    const sedesStr = Array.isArray(sedes_autorizadas)
      ? sedes_autorizadas.join(',')
      : String(sedes_autorizadas || sede_asignada || 'JULIACA');

    const [result] = await conn.query(
      `INSERT INTO usuarios
       (nombre_completo, tipo_documento, numero_documento, telefono, email, password_hash, rol, modalidad_flota, sueldo_base, sede_asignada, sedes_autorizadas)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nombre_completo.trim(),
        tipo_documento,
        numero_documento.trim(),
        telefono.trim(),
        email ? email.trim().toLowerCase() : null,
        hash,
        rol,
        rol === 'MOTORIZADO' ? modalidad_flota : 'NO_APLICA',
        Number(sueldo_base) || 0,
        rol === 'SUPERADMIN' ? 'TODAS' : sede_asignada || 'JULIACA',
        rol === 'SUPERADMIN' ? 'TODAS,JULIACA,AZANGARO,LAMPA' : sedesStr,
      ]
    );

    const idUsuario = result.insertId;

    for (const p of permisos) {
      await conn.query(
        `INSERT INTO permisos_usuario (id_usuario, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          idUsuario,
          p.modulo,
          p.puede_ver ? 1 : 0,
          p.puede_crear ? 1 : 0,
          p.puede_editar ? 1 : 0,
          p.puede_eliminar ? 1 : 0,
        ]
      );
    }

    await conn.commit();
    return res.status(201).json({ ok: true, id_usuario: idUsuario, message: 'Usuario creado' });
  } catch (error) {
    await conn.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'DNI/RUC o correo ya registrado' });
    }
    next(error);
  } finally {
    conn.release();
  }
}

async function actualizarPermisosUsuario(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    const { permisos = [], sede_asignada, sedes_autorizadas } = req.body;

    await conn.beginTransaction();

    if (sede_asignada || sedes_autorizadas) {
      const sedesStr = Array.isArray(sedes_autorizadas)
        ? sedes_autorizadas.join(',')
        : String(sedes_autorizadas || sede_asignada || 'JULIACA');
      await conn.query(
        `UPDATE usuarios SET sede_asignada = COALESCE(?, sede_asignada), sedes_autorizadas = ? WHERE id_usuario = ?`,
        [sede_asignada || null, sedesStr, id]
      );
    }

    await conn.query(`DELETE FROM permisos_usuario WHERE id_usuario = ?`, [id]);

    for (const p of permisos) {
      await conn.query(
        `INSERT INTO permisos_usuario (id_usuario, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          id,
          p.modulo,
          p.puede_ver ? 1 : 0,
          p.puede_crear ? 1 : 0,
          p.puede_editar ? 1 : 0,
          p.puede_eliminar ? 1 : 0,
        ]
      );
    }

    await conn.commit();
    return res.json({ ok: true, message: 'Permisos y sedes actualizados' });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

async function toggleEstadoUsuario(req, res, next) {
  try {
    const { id } = req.params;
    const { activo } = req.body;
    await pool.query(`UPDATE usuarios SET activo = ? WHERE id_usuario = ?`, [activo ? 1 : 0, id]);
    return res.json({ ok: true, message: activo ? 'Usuario activado' : 'Usuario desactivado' });
  } catch (error) {
    next(error);
  }
}

async function listarRoles(req, res, next) {
  try {
    const [roles] = await pool.query(`SELECT * FROM roles_personalizados ORDER BY id_rol DESC`);
    const parsed = roles.map((r) => ({
      ...r,
      permisos: typeof r.permisos_json === 'string' ? JSON.parse(r.permisos_json) : r.permisos_json,
    }));
    return res.json({ ok: true, roles: parsed });
  } catch (error) {
    next(error);
  }
}

async function crearRol(req, res, next) {
  try {
    const { nombre_rol, rol_base = 'CENTRAL', descripcion = '', permisos = [] } = req.body;
    if (!nombre_rol) {
      return res.status(400).json({ ok: false, message: 'El nombre del rol es obligatorio' });
    }
    const [ins] = await pool.query(
      `INSERT INTO roles_personalizados (nombre_rol, rol_base, descripcion, permisos_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         rol_base = VALUES(rol_base),
         descripcion = VALUES(descripcion),
         permisos_json = VALUES(permisos_json)`,
      [nombre_rol.trim().toUpperCase(), rol_base, descripcion.trim(), JSON.stringify(permisos)]
    );
    return res.status(201).json({ ok: true, id_rol: ins.insertId, message: 'Rol guardado con sus facultades' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listarUsuarios,
  crearUsuario,
  actualizarPermisosUsuario,
  toggleEstadoUsuario,
  listarRoles,
  crearRol,
};
