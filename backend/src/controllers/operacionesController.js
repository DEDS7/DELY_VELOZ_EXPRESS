const multer = require('multer');
const path = require('path');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { confirmarDescuentoStock, liberarStockReservado } = require('../services/tarifaStockService');
const { realtimeBus, emitirActualizacion } = require('../services/realtimeBus');

const storageEvidencias = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads/evidencias')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg');
    cb(null, `evid_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const storageGastos = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads/gastos')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg');
    cb(null, `gasto_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const uploadEvidencias = multer({ storage: storageEvidencias }).fields([
  { name: 'foto_1', maxCount: 1 },
  { name: 'foto_2', maxCount: 1 },
]);

const uploadGasto = multer({ storage: storageGastos }).single('foto_comprobante');

async function asignarRuta(req, res, next) {
  try {
    const { id_encomienda, id_motorizado, fecha_asignacion, orden_reparto = 1, es_fuera_horario = 0 } = req.body;
    if (!id_encomienda || !id_motorizado) {
      return res.status(400).json({ ok: false, message: 'Encomienda y motorizado son obligatorios' });
    }

    const [ins] = await pool.query(
      `INSERT INTO rutas_motorizado (id_encomienda, id_motorizado, fecha_asignacion, orden_reparto, es_fuera_horario, estado_asignacion)
       VALUES (?, ?, ?, ?, ?, 'ACTIVA')`,
      [id_encomienda, id_motorizado, fecha_asignacion || new Date().toISOString().slice(0, 10), orden_reparto, es_fuera_horario ? 1 : 0]
    );

    await pool.query(`UPDATE encomiendas SET estado_actual = 'ASIGNADO_RUTA' WHERE id_encomienda = ?`, [id_encomienda]);
    emitirActualizacion({ tipo: 'RUTA_ASIGNADA', id_encomienda: Number(id_encomienda), id_motorizado: Number(id_motorizado) });
    return res.status(201).json({ ok: true, id_ruta: ins.insertId, message: 'Pedido asignado a motorizado' });
  } catch (error) {
    next(error);
  }
}

async function asignarMasivo(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { ids_encomiendas = [], id_motorizado, es_fuera_horario = 0 } = req.body;
    if (!Array.isArray(ids_encomiendas) || ids_encomiendas.length === 0 || !id_motorizado) {
      return res.status(400).json({ ok: false, message: 'Selecciona al menos un pedido y un motorizado' });
    }

    await conn.beginTransaction();
    let orden = 1;
    for (const idEnc of ids_encomiendas) {
      await conn.query(
        `INSERT INTO rutas_motorizado (id_encomienda, id_motorizado, fecha_asignacion, orden_reparto, es_fuera_horario, estado_asignacion)
         VALUES (?, ?, CURDATE(), ?, ?, 'ACTIVA')`,
        [Number(idEnc), Number(id_motorizado), orden++, es_fuera_horario ? 1 : 0]
      );
      await conn.query(`UPDATE encomiendas SET estado_actual = 'ASIGNADO_RUTA' WHERE id_encomienda = ?`, [Number(idEnc)]);
    }
    await conn.commit();
    emitirActualizacion({ tipo: 'DESPACHO_MASIVO', id_motorizado: Number(id_motorizado), cantidad: ids_encomiendas.length });
    return res.status(201).json({ ok: true, message: `${ids_encomiendas.length} pedidos asignados a ruta` });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

async function ajustarRutaCaliente(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { accion, id_ruta, id_encomienda, id_motorizado_nuevo, motivo_ajuste, es_fuera_horario = 0 } = req.body;
    if (!motivo_ajuste || !motivo_ajuste.trim()) {
      return res.status(400).json({ ok: false, message: 'Debes indicar el motivo del ajuste en caliente' });
    }

    await conn.beginTransaction();

    if (accion === 'QUITAR' && id_ruta) {
      const [rRows] = await conn.query(`SELECT id_encomienda FROM rutas_motorizado WHERE id_ruta = ? LIMIT 1`, [id_ruta]);
      if (rRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ ok: false, message: 'Ruta no encontrada' });
      }
      await conn.query(
        `UPDATE rutas_motorizado SET estado_asignacion = 'FALLIDA', motivo_ajuste = ? WHERE id_ruta = ?`,
        [`QUITADO EN CALIENTE: ${motivo_ajuste.trim()}`, id_ruta]
      );
      await conn.query(`UPDATE encomiendas SET estado_actual = 'EN_ALMACEN_DESTINO' WHERE id_encomienda = ?`, [
        rRows[0].id_encomienda,
      ]);
    } else if (accion === 'REASIGNAR' && id_ruta && id_motorizado_nuevo) {
      const [rRows] = await conn.query(`SELECT id_encomienda FROM rutas_motorizado WHERE id_ruta = ? LIMIT 1`, [id_ruta]);
      if (rRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ ok: false, message: 'Ruta no encontrada' });
      }
      await conn.query(
        `UPDATE rutas_motorizado SET id_motorizado = ?, motivo_ajuste = ? WHERE id_ruta = ?`,
        [Number(id_motorizado_nuevo), `REASIGNADO: ${motivo_ajuste.trim()}`, id_ruta]
      );
    } else if (accion === 'ANADIR' && id_encomienda && id_motorizado_nuevo) {
      await conn.query(
        `INSERT INTO rutas_motorizado (id_encomienda, id_motorizado, fecha_asignacion, orden_reparto, es_fuera_horario, motivo_ajuste, estado_asignacion)
         VALUES (?, ?, CURDATE(), 99, ?, ?, 'ACTIVA')`,
        [Number(id_encomienda), Number(id_motorizado_nuevo), es_fuera_horario ? 1 : 0, `AÑADIDO EN CALIENTE: ${motivo_ajuste.trim()}`]
      );
      await conn.query(`UPDATE encomiendas SET estado_actual = 'ASIGNADO_RUTA' WHERE id_encomienda = ?`, [
        Number(id_encomienda),
      ]);
    } else {
      await conn.rollback();
      return res.status(400).json({ ok: false, message: 'Parámetros inválidos para ajuste de ruta' });
    }

    await conn.commit();
    emitirActualizacion({ tipo: 'AJUSTE_RUTA_CALIENTE', accion, id_ruta: id_ruta || null, id_encomienda: id_encomienda || null });
    return res.json({ ok: true, message: 'Ajuste de ruta en caliente aplicado correctamente' });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

async function miHistorialMovil(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, e.codigo_interno, e.destinatario_nombre, e.sede_destino, e.sector_entrega,
              e.direccion_entrega, e.estado_actual, e.monto_flete
       FROM rutas_motorizado r
       INNER JOIN encomiendas e ON e.id_encomienda = r.id_encomienda
       WHERE r.id_motorizado = ? AND DATE(r.fecha_asignacion) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
       ORDER BY r.id_ruta DESC LIMIT 100`,
      [req.user.id_usuario]
    );
    return res.json({ ok: true, historial: rows });
  } catch (error) {
    next(error);
  }
}

async function listarRutas(req, res, next) {
  try {
    const { sede } = req.query;
    let sql = `
      SELECT r.*, e.codigo_interno, e.destinatario_nombre, e.sede_destino, e.sector_entrega,
             e.estado_actual, e.intentos_visita, u.nombre_completo AS motorizado_nombre,
             (SELECT ec.motivo_incidencia FROM evidencias_campo ec WHERE ec.id_encomienda = e.id_encomienda ORDER BY ec.id_evidencia DESC LIMIT 1) AS ultimo_motivo_campo,
             (SELECT ec.tipo_cierre FROM evidencias_campo ec WHERE ec.id_encomienda = e.id_encomienda ORDER BY ec.id_evidencia DESC LIMIT 1) AS ultimo_tipo_cierre,
             (SELECT h.observacion FROM trazabilidad_escaneos h WHERE h.id_encomienda = e.id_encomienda ORDER BY h.id_escaneo DESC LIMIT 1) AS ultima_observacion
      FROM rutas_motorizado r
      INNER JOIN encomiendas e ON e.id_encomienda = r.id_encomienda
      INNER JOIN usuarios u ON u.id_usuario = r.id_motorizado
      WHERE 1=1
    `;
    const params = [];
    if (sede && sede !== 'TODAS') {
      sql += ' AND e.sede_destino = ?';
      params.push(sede.toUpperCase());
    }
    sql += ' ORDER BY r.id_ruta DESC LIMIT 120';
    const [rutas] = await pool.query(sql, params);
    return res.json({ ok: true, rutas });
  } catch (error) {
    next(error);
  }
}

async function miRuta(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, e.codigo_interno, e.codigo_externo, e.destinatario_nombre,
              e.destinatario_telefono, e.sede_destino, e.sector_entrega,
              e.direccion_entrega, e.referencia_direccion, e.descripcion_contenido,
              e.es_contraentrega, e.monto_producto_cobrar, e.monto_flete,
              e.quien_paga_flete, e.intentos_visita, e.estado_actual
       FROM rutas_motorizado r
       INNER JOIN encomiendas e ON e.id_encomienda = r.id_encomienda
       WHERE r.id_motorizado = ? AND r.estado_asignacion = 'ACTIVA'
       ORDER BY r.orden_reparto ASC, r.id_ruta ASC`,
      [req.user.id_usuario]
    );
    return res.json({ ok: true, pedidos: rows });
  } catch (error) {
    next(error);
  }
}

async function miResumenMovil(req, res, next) {
  try {
    const [[hoy]] = await pool.query(
      `SELECT COUNT(*) AS entregas_hoy,
              COALESCE(SUM(e.monto_flete), 0) AS fletes_hoy,
              COALESCE(SUM(t.puntos_entrega), 0) AS puntos_hoy
       FROM rutas_motorizado r
       INNER JOIN encomiendas e ON e.id_encomienda = r.id_encomienda
       LEFT JOIN tarifas_sede t ON t.id_tarifa = e.id_tarifa
       WHERE r.id_motorizado = ? AND r.estado_asignacion = 'COMPLETADA' AND DATE(r.fecha_asignacion) = CURDATE()`,
      [req.user.id_usuario]
    );

    const [[usuario]] = await pool.query(
      `SELECT puntos_acumulados, modalidad_flota, sueldo_base, sede_asignada
       FROM usuarios WHERE id_usuario = ? LIMIT 1`,
      [req.user.id_usuario]
    );

    const [gastos] = await pool.query(
      `SELECT * FROM gastos_flota WHERE id_motorizado = ? ORDER BY id_gasto DESC LIMIT 30`,
      [req.user.id_usuario]
    );

    const sedeMotorizado = usuario?.sede_asignada && usuario.sede_asignada !== 'TODAS' ? usuario.sede_asignada : 'JULIACA';
    const [bonos] = await pool.query(
      `SELECT * FROM bonos_clima_sede WHERE sede = ? LIMIT 1`,
      [sedeMotorizado]
    );

    return res.json({
      ok: true,
      resumen: {
        entregas_hoy: Number(hoy?.entregas_hoy || 0),
        fletes_hoy: Number(hoy?.fletes_hoy || 0),
        puntos_hoy: Number(hoy?.puntos_hoy || 0),
        puntos_acumulados: Number(usuario?.puntos_acumulados || 0),
        modalidad_flota: usuario?.modalidad_flota || 'FIJO',
        bono_clima: bonos[0] || { sede: sedeMotorizado, activo: 0, monto_bono: 0 },
        gastos,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function registrarGastoMovil(req, res, next) {
  try {
    const { concepto = 'COMBUSTIBLE', numero_comprobante, monto, fecha_gasto } = req.body;
    if (!numero_comprobante || !monto || !req.file) {
      return res.status(400).json({
        ok: false,
        message: 'Concepto, número de comprobante, monto y foto de factura/boleta son obligatorios',
      });
    }

    const fotoUrl = `/uploads/gastos/${req.file.filename}`;
    await pool.query(
      `INSERT INTO gastos_flota (id_motorizado, concepto, numero_comprobante, monto, foto_comprobante_url, estado_aprobacion, fecha_gasto)
       VALUES (?, ?, ?, ?, ?, 'PENDIENTE', ?)`,
      [
        req.user.id_usuario,
        concepto,
        numero_comprobante.trim(),
        Number(monto),
        fotoUrl,
        fecha_gasto || new Date().toISOString().slice(0, 10),
      ]
    );

    emitirActualizacion({ tipo: 'GASTO_REGISTRADO', id_motorizado: req.user.id_usuario });
    return res.status(201).json({ ok: true, message: 'Gasto registrado para aprobación de Caja/Finanzas' });
  } catch (error) {
    next(error);
  }
}

async function actualizarGps(req, res, next) {
  try {
    const { latitud, longitud } = req.body;
    if (latitud === undefined || longitud === undefined) {
      return res.status(400).json({ ok: false, message: 'Coordenadas GPS requeridas' });
    }
    await pool.query(
      `UPDATE rutas_motorizado
       SET ultima_latitud = ?, ultima_longitud = ?
       WHERE id_motorizado = ? AND estado_asignacion = 'ACTIVA'`,
      [Number(latitud), Number(longitud), req.user.id_usuario]
    );
    emitirActualizacion({ tipo: 'GPS_ACTUALIZADO', id_motorizado: req.user.id_usuario });
    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
}

async function registrarLlamada(req, res, next) {
  try {
    const { id_ruta } = req.body;
    await pool.query(
      `UPDATE rutas_motorizado
       SET llamada_previa_realizada = 1, hora_llamada_previa = NOW()
       WHERE id_ruta = ? AND id_motorizado = ?`,
      [id_ruta, req.user.id_usuario]
    );
    emitirActualizacion({ tipo: 'LLAMADA_REGISTRADA', id_ruta: Number(id_ruta), id_motorizado: req.user.id_usuario });
    return res.json({ ok: true, message: 'Llamada previa registrada en el sistema' });
  } catch (error) {
    next(error);
  }
}

async function cerrarPedidoCampo(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      id_ruta,
      tipo_cierre,
      motivo_incidencia,
      latitud,
      longitud,
      metodo_pago = 'EFECTIVO',
      codigo_operacion_digital,
    } = req.body;

    if (!id_ruta || !tipo_cierre || latitud === undefined || longitud === undefined) {
      return res.status(400).json({ ok: false, message: 'Faltan datos de cierre o coordenadas GPS' });
    }

    const f1 = req.files?.foto_1?.[0];
    const f2 = req.files?.foto_2?.[0];
    if (!f1 || !f2) {
      return res.status(400).json({
        ok: false,
        message: 'Es obligatorio adjuntar mínimo 2 fotografías geolocalizadas para cerrar el pedido',
      });
    }

    await conn.beginTransaction();

    const [rRows] = await conn.query(
      `SELECT r.*, e.id_tarifa, e.intentos_visita, e.monto_flete, e.monto_producto_cobrar, e.es_contraentrega, e.quien_paga_flete,
              COALESCE(t.puntos_entrega, 10) AS puntos_entrega
       FROM rutas_motorizado r
       INNER JOIN encomiendas e ON e.id_encomienda = r.id_encomienda
       LEFT JOIN tarifas_sede t ON t.id_tarifa = e.id_tarifa
       WHERE r.id_ruta = ? AND r.id_motorizado = ? FOR UPDATE`,
      [id_ruta, req.user.id_usuario]
    );

    if (rRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: 'Ruta no encontrada' });
    }

    const ruta = rRows[0];

    if (tipo_cierre === 'VISITA_FALLIDA' && Number(ruta.llamada_previa_realizada) !== 1) {
      await conn.rollback();
      return res.status(400).json({
        ok: false,
        message: 'Debes registrar la llamada previa al destinatario antes de marcar una visita fallida',
      });
    }

    const foto1Url = `/uploads/evidencias/${f1.filename}`;
    const foto2Url = `/uploads/evidencias/${f2.filename}`;

    await conn.query(
      `INSERT INTO evidencias_campo
       (id_ruta, id_encomienda, tipo_cierre, motivo_incidencia, foto_1_url, foto_2_url, latitud_captura, longitud_captura)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ruta.id_ruta,
        ruta.id_encomienda,
        tipo_cierre,
        tipo_cierre === 'VISITA_FALLIDA' ? motivo_incidencia || 'No responde / Ausente' : null,
        foto1Url,
        foto2Url,
        Number(latitud),
        Number(longitud),
      ]
    );

    if (tipo_cierre === 'ENTREGA_EXITOSA') {
      await conn.query(`UPDATE encomiendas SET estado_actual = 'ENTREGADO' WHERE id_encomienda = ?`, [ruta.id_encomienda]);
      await conn.query(`UPDATE rutas_motorizado SET estado_asignacion = 'COMPLETADA' WHERE id_ruta = ?`, [ruta.id_ruta]);
      await conn.query(
        `UPDATE usuarios SET puntos_acumulados = COALESCE(puntos_acumulados, 0) + ? WHERE id_usuario = ?`,
        [Number(ruta.puntos_entrega || 10), req.user.id_usuario]
      );
      await confirmarDescuentoStock(conn, ruta.id_encomienda);

      const montoCobrado =
        Number(ruta.es_contraentrega) === 1
          ? Number(ruta.monto_producto_cobrar) + (ruta.quien_paga_flete === 'DESTINATARIO' ? Number(ruta.monto_flete) : 0)
          : ruta.quien_paga_flete === 'DESTINATARIO'
          ? Number(ruta.monto_flete)
          : 0;

      if (montoCobrado > 0) {
        await conn.query(
          `INSERT INTO caja_movimientos
           (id_encomienda, id_usuario_registro, tipo_movimiento, metodo_pago, monto, codigo_operacion_digital)
           VALUES (?, ?, 'INGRESO_CONTRAENTREGA', ?, ?, ?)`,
          [ruta.id_encomienda, req.user.id_usuario, metodo_pago, montoCobrado, codigo_operacion_digital || null]
        );
      }
    } else {
      const nuevosIntentos = Number(ruta.intentos_visita) + 1;
      const superoLimite = nuevosIntentos >= 2;
      const estadoFinal = superoLimite ? 'DEVUELTO_ORIGEN' : 'INCIDENCIA_REPROGRAMADO';

      await conn.query(
        `UPDATE encomiendas
         SET intentos_visita = ?,
             estado_actual = ?,
             fecha_programada = DATE_ADD(fecha_programada, INTERVAL 1 DAY)
         WHERE id_encomienda = ?`,
        [nuevosIntentos, estadoFinal, ruta.id_encomienda]
      );

      await conn.query(`UPDATE rutas_motorizado SET estado_asignacion = 'FALLIDA' WHERE id_ruta = ?`, [ruta.id_ruta]);

      if (superoLimite) {
        await liberarStockReservado(conn, ruta.id_encomienda);
      }
    }

    await conn.commit();
    emitirActualizacion({
      tipo: tipo_cierre === 'ENTREGA_EXITOSA' ? 'ENTREGA_EXITOSA' : 'INCIDENCIA_CAMPO',
      id_ruta: ruta.id_ruta,
      id_encomienda: ruta.id_encomienda,
      id_motorizado: req.user.id_usuario,
    });
    return res.json({ ok: true, message: 'Cierre de campo registrado con evidencias geolocalizadas' });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

const ORDEN_ESTADOS = {
  REGISTRADO: 1,
  EN_ALMACEN_ORIGEN: 2,
  EN_TRANSITO_SEDE: 3,
  EN_ALMACEN_DESTINO: 4,
  ASIGNADO_RUTA: 5,
  EN_CAMINO: 6,
  INCIDENCIA_REPROGRAMADO: 6,
  ENTREGADO: 7,
  DEVUELTO_ORIGEN: 8,
  ANULADO: 9,
};

async function obtenerHistorialPedido(req, res, next) {
  try {
    const idEncomienda = Number(req.params.id_encomienda);
    const [[pedido]] = await pool.query(
      `SELECT id_encomienda, codigo_interno, codigo_externo, destinatario_nombre, destinatario_telefono,
              sede_destino, sector_entrega, direccion_entrega, estado_actual, intentos_visita, creado_en
       FROM encomiendas WHERE id_encomienda = ? LIMIT 1`,
      [idEncomienda]
    );
    if (!pedido) {
      return res.status(404).json({ ok: false, message: 'Pedido no encontrado' });
    }
    const [historial] = await pool.query(
      `SELECT etapa, sede_operacion, observacion, fecha_hora
       FROM trazabilidad_escaneos WHERE id_encomienda = ? ORDER BY fecha_hora ASC`,
      [idEncomienda]
    );
    const [visitas] = await pool.query(
      `SELECT id_evidencia, tipo_cierre, motivo_incidencia, foto_1_url, foto_2_url,
              latitud_captura, longitud_captura, fecha_hora
       FROM evidencias_campo WHERE id_encomienda = ? ORDER BY fecha_hora ASC`,
      [idEncomienda]
    );
    const [rutas] = await pool.query(
      `SELECT r.id_ruta, r.estado_asignacion, r.motivo_ajuste, r.llamada_previa_realizada, r.hora_llamada_previa,
              r.fecha_asignacion, u.nombre_completo AS motorizado_nombre
       FROM rutas_motorizado r
       INNER JOIN usuarios u ON u.id_usuario = r.id_motorizado
       WHERE r.id_encomienda = ? ORDER BY r.id_ruta DESC`,
      [idEncomienda]
    );
    return res.json({ ok: true, pedido, historial, visitas, rutas });
  } catch (error) {
    next(error);
  }
}

async function cambiarEstadoPedido(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { id_encomienda, id_ruta, nuevo_estado, motivo } = req.body;
    if (!id_encomienda || !nuevo_estado || !motivo || !motivo.trim()) {
      return res.status(400).json({ ok: false, message: 'Pedido, nuevo estado y motivo son obligatorios' });
    }
    if (!ORDEN_ESTADOS[nuevo_estado]) {
      return res.status(400).json({ ok: false, message: 'Estado destino no válido' });
    }

    await conn.beginTransaction();
    const [[enc]] = await conn.query(
      `SELECT id_encomienda, estado_actual, intentos_visita FROM encomiendas WHERE id_encomienda = ? FOR UPDATE`,
      [Number(id_encomienda)]
    );
    if (!enc) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: 'Pedido no encontrado' });
    }

    if (['ENTREGADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(enc.estado_actual)) {
      await conn.rollback();
      return res.status(400).json({
        ok: false,
        message: `El pedido ya está en estado final (${enc.estado_actual}) y no puede retroceder.`,
      });
    }

    const ordenActual = ORDEN_ESTADOS[enc.estado_actual] || 0;
    const ordenNuevo = ORDEN_ESTADOS[nuevo_estado];
    const esReprogramacionDesdeRuta =
      enc.estado_actual === 'INCIDENCIA_REPROGRAMADO' && ['ASIGNADO_RUTA', 'EN_CAMINO'].includes(nuevo_estado);

    if (ordenNuevo < ordenActual && !esReprogramacionDesdeRuta) {
      await conn.rollback();
      return res.status(400).json({
        ok: false,
        message: `Bloqueo de retroceso: no se puede pasar de ${enc.estado_actual} a ${nuevo_estado}.`,
      });
    }

    let estadoFinal = nuevo_estado;
    let nuevosIntentos = Number(enc.intentos_visita || 0);

    if (nuevo_estado === 'INCIDENCIA_REPROGRAMADO') {
      nuevosIntentos += 1;
      if (nuevosIntentos >= 2) {
        estadoFinal = 'DEVUELTO_ORIGEN';
      }
    }

    await conn.query(
      `UPDATE encomiendas SET estado_actual = ?, intentos_visita = ? WHERE id_encomienda = ?`,
      [estadoFinal, nuevosIntentos, Number(id_encomienda)]
    );

    if (id_ruta) {
      let estadoRuta = 'ACTIVA';
      if (estadoFinal === 'ENTREGADO') estadoRuta = 'COMPLETADA';
      if (['INCIDENCIA_REPROGRAMADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(estadoFinal)) estadoRuta = 'FALLIDA';
      await conn.query(
        `UPDATE rutas_motorizado SET estado_asignacion = ?, motivo_ajuste = ? WHERE id_ruta = ?`,
        [estadoRuta, `ESTADO -> ${estadoFinal}: ${motivo.trim()}`, Number(id_ruta)]
      );
    }

    if (estadoFinal === 'ENTREGADO') {
      await confirmarDescuentoStock(conn, Number(id_encomienda));
    } else if (['DEVUELTO_ORIGEN', 'ANULADO'].includes(estadoFinal)) {
      await liberarStockReservado(conn, Number(id_encomienda));
    }

    await conn.commit();
    emitirActualizacion({ tipo: 'ESTADO_PEDIDO_ACTUALIZADO', id_encomienda: Number(id_encomienda), estado: estadoFinal });
    return res.json({ ok: true, estado_actual: estadoFinal, message: `Estado actualizado a ${estadoFinal}` });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

function streamEventos(req, res) {
  const token = req.query.token || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) {
    return res.status(401).json({ ok: false, message: 'Token requerido para eventos en tiempo real' });
  }
  try {
    jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ ok: false, message: 'Token inválido' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, timestamp: new Date().toISOString() })}\n\n`);

  const onUpdate = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  realtimeBus.on('actualizacion', onUpdate);
  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    realtimeBus.off('actualizacion', onUpdate);
  });
}

module.exports = {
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
};
