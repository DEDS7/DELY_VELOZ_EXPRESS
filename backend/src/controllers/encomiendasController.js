const { pool } = require('../config/db');
const { obtenerTarifa, reservarStockConvenio, liberarStockReservado } = require('../services/tarifaStockService');
const { emitirActualizacion } = require('../services/realtimeBus');

function generarCodigoInterno() {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `DV-${new Date().getFullYear()}-${rand}`;
}

async function getConvenioIdDeUsuario(idUsuario) {
  const [rows] = await pool.query(
    `SELECT id_convenio, categoria_tarifa, razon_social, nombre_comercial FROM convenios WHERE id_usuario = ? AND activo = 1 LIMIT 1`,
    [idUsuario]
  );
  return rows[0] || null;
}

const ORDEN_ETAPAS = {
  ADMISION_ALMACEN: 1,
  DESPACHO_INTERPROVINCIAL: 2,
  ARRIBO_SEDE: 3,
  SALIDA_RUTA: 4,
  RETORNO_ALMACEN: 5,
};

const ORDEN_ESTADO_ACTUAL = {
  REGISTRADO: 0,
  EN_ALMACEN_ORIGEN: 1,
  EN_TRANSITO_SEDE: 2,
  EN_ALMACEN_DESTINO: 3,
  ASIGNADO_RUTA: 3,
  EN_CAMINO: 4,
  INCIDENCIA_REPROGRAMADO: 4,
  ENTREGADO: 6,
  DEVUELTO_ORIGEN: 6,
  ANULADO: 6,
};

async function listarEncomiendas(req, res, next) {
  try {
    const { sede, estado, convenioId, porConfirmar } = req.query;
    let sql = `
      SELECT e.*, c.nombre_comercial AS convenio_nombre, c.ruc AS convenio_ruc
      FROM encomiendas e
      LEFT JOIN convenios c ON c.id_convenio = e.id_convenio
      WHERE 1=1
    `;
    const params = [];

    if (req.user.rol === 'CONVENIO' || req.user.rol === 'CORPORATIVO') {
      const conv = await getConvenioIdDeUsuario(req.user.id_usuario);
      if (!conv) return res.json({ ok: true, encomiendas: [] });
      sql += ' AND e.id_convenio = ?';
      params.push(conv.id_convenio);
    } else if (req.user.rol === 'PERSONA') {
      sql += ' AND e.id_remitente_usuario = ?';
      params.push(req.user.id_usuario);
    } else if (convenioId) {
      sql += ' AND e.id_convenio = ?';
      params.push(convenioId);
    }

    if (porConfirmar === '1') {
      sql += ' AND e.confirmado_agencia = 0';
    }

    if (sede && sede !== 'TODAS') {
      sql += ' AND e.sede_destino = ?';
      params.push(sede.toUpperCase());
    }
    if (estado) {
      sql += ' AND e.estado_actual = ?';
      params.push(estado);
    }
    sql += ' ORDER BY e.id_encomienda DESC LIMIT 250';

    const [rows] = await pool.query(sql, params);
    return res.json({ ok: true, encomiendas: rows });
  } catch (error) {
    next(error);
  }
}

async function crearEncomienda(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      codigo_externo,
      id_convenio,
      remitente_nombre,
      remitente_telefono,
      destinatario_nombre,
      destinatario_dni,
      destinatario_telefono,
      sede_destino,
      sector_entrega = 'URBANO CENTRAL',
      ubigeo_sector = null,
      direccion_entrega,
      referencia_direccion,
      descripcion_contenido,
      peso_kg = 1,
      tamano_paquete = 'MEDIANO',
      es_contraentrega = 0,
      monto_producto_cobrar = 0,
      quien_paga_flete = 'DESTINATARIO',
      fecha_programada,
      items_stock = [],
    } = req.body;

    if (!destinatario_nombre || !destinatario_telefono || !sede_destino || !direccion_entrega || !descripcion_contenido) {
      return res.status(400).json({ ok: false, message: 'Completa los datos obligatorios de envío y destino' });
    }

    await conn.beginTransaction();

    let categoria = 'REGULAR';
    let convRow = null;
    let convenioFinalId = id_convenio || null;
    let origenRegistro = 'AGENCIA';
    let confirmadoAgencia = 1;

    if (req.user.rol === 'CONVENIO' || req.user.rol === 'CORPORATIVO') {
      origenRegistro = 'CONVENIO';
      confirmadoAgencia = 0;
      convRow = await getConvenioIdDeUsuario(req.user.id_usuario);
      if (convRow) {
        convenioFinalId = convRow.id_convenio;
        categoria = convRow.categoria_tarifa || 'B';
      }
    } else if (req.user.rol === 'PERSONA') {
      origenRegistro = 'CLIENTE';
      confirmadoAgencia = 0;
    } else if (convenioFinalId) {
      const [cRows] = await conn.query(`SELECT * FROM convenios WHERE id_convenio = ? LIMIT 1`, [convenioFinalId]);
      if (cRows.length > 0) {
        convRow = cRows[0];
        categoria = convRow.categoria_tarifa || 'B';
      }
    }

    const tarifa = await obtenerTarifa(conn, {
      sede_destino,
      sector_zona: sector_entrega,
      categoria_cliente: categoria,
    });

    const codigoInterno = generarCodigoInterno();

    const [ins] = await conn.query(
      `INSERT INTO encomiendas (
        codigo_interno, codigo_externo, id_remitente_usuario, id_convenio, id_tarifa,
        remitente_nombre, remitente_telefono, destinatario_nombre, destinatario_dni,
        destinatario_telefono, sede_destino, sector_entrega, ubigeo_sector, direccion_entrega,
        referencia_direccion, descripcion_contenido, peso_kg, tamano_paquete,
        es_contraentrega, monto_producto_cobrar, monto_flete, quien_paga_flete,
        origen_registro, confirmado_agencia, estado_actual, fecha_programada
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'REGISTRADO', ?)`,
      [
        codigoInterno,
        codigo_externo ? String(codigo_externo).trim() : null,
        req.user.id_usuario,
        convenioFinalId,
        tarifa.id_tarifa,
        remitente_nombre || convRow?.razon_social || req.user.nombre_completo,
        remitente_telefono || req.user.telefono || '951000000',
        destinatario_nombre.trim(),
        destinatario_dni ? String(destinatario_dni).trim() : null,
        destinatario_telefono.trim(),
        sede_destino.toUpperCase(),
        sector_entrega.trim(),
        ubigeo_sector,
        direccion_entrega.trim(),
        referencia_direccion ? referencia_direccion.trim() : null,
        descripcion_contenido.trim(),
        Number(peso_kg) || 1,
        tamano_paquete || 'MEDIANO',
        es_contraentrega ? 1 : 0,
        Number(monto_producto_cobrar) || 0,
        Number(tarifa.precio_flete),
        quien_paga_flete,
        origenRegistro,
        confirmadoAgencia,
        fecha_programada || new Date().toISOString().slice(0, 10),
      ]
    );

    const idEncomienda = ins.insertId;

    if (Array.isArray(items_stock) && items_stock.length > 0) {
      await reservarStockConvenio(conn, idEncomienda, items_stock);
    }

    await conn.commit();
    return res.status(201).json({
      ok: true,
      id_encomienda: idEncomienda,
      codigo_interno: codigoInterno,
      monto_flete: Number(tarifa.precio_flete),
      message: 'Encomienda registrada correctamente',
    });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

async function confirmarEncomiendaAgencia(req, res, next) {
  try {
    const { id } = req.params;
    const { peso_kg, tamano_paquete, quien_paga_flete, es_contraentrega, monto_producto_cobrar } = req.body;

    await pool.query(
      `UPDATE encomiendas
       SET confirmado_agencia = 1,
           peso_kg = COALESCE(?, peso_kg),
           tamano_paquete = COALESCE(?, tamano_paquete),
           quien_paga_flete = COALESCE(?, quien_paga_flete),
           es_contraentrega = COALESCE(?, es_contraentrega),
           monto_producto_cobrar = COALESCE(?, monto_producto_cobrar),
           estado_actual = IF(estado_actual = 'REGISTRADO', 'EN_ALMACEN_ORIGEN', estado_actual)
       WHERE id_encomienda = ?`,
      [
        peso_kg !== undefined ? Number(peso_kg) : null,
        tamano_paquete || null,
        quien_paga_flete || null,
        es_contraentrega !== undefined ? (es_contraentrega ? 1 : 0) : null,
        monto_producto_cobrar !== undefined ? Number(monto_producto_cobrar) : null,
        id,
      ]
    );

    return res.json({ ok: true, message: 'Pedido verificado y recibido físicamente en agencia' });
  } catch (error) {
    next(error);
  }
}

async function reprogramarEncomienda(req, res, next) {
  try {
    const { id } = req.params;
    const { fecha_programada } = req.body;
    await pool.query(
      `UPDATE encomiendas
       SET estado_actual = 'INCIDENCIA_REPROGRAMADO',
           fecha_programada = COALESCE(?, DATE_ADD(CURDATE(), INTERVAL 1 DAY))
       WHERE id_encomienda = ?`,
      [fecha_programada || null, id]
    );
    return res.json({ ok: true, message: 'Pedido reprogramado correctamente' });
  } catch (error) {
    next(error);
  }
}

async function cargaMasivaCsv(req, res, next) {
  const { filas = [], id_convenio, sede_destino_defecto = 'JULIACA' } = req.body;
  if (!Array.isArray(filas) || filas.length === 0) {
    return res.status(400).json({ ok: false, message: 'No se enviaron filas para procesar' });
  }

  let convId = id_convenio || null;
  let categoria = convId ? 'B' : 'REGULAR';
  let origen = 'AGENCIA';
  let confirmado = 1;

  if (req.user.rol === 'CONVENIO' || req.user.rol === 'CORPORATIVO') {
    origen = 'CONVENIO';
    confirmado = 0;
    const conv = await getConvenioIdDeUsuario(req.user.id_usuario);
    if (conv) {
      convId = conv.id_convenio;
      categoria = conv.categoria_tarifa || 'B';
    }
  } else if (convId) {
    const [cRows] = await pool.query(`SELECT categoria_tarifa FROM convenios WHERE id_convenio = ? LIMIT 1`, [convId]);
    if (cRows.length > 0) categoria = cRows[0].categoria_tarifa || 'B';
  }

  const guardados = [];
  const errores = [];

  for (let i = 0; i < filas.length; i++) {
    const f = filas[i];
    const nroFila = i + 1;
    if (!f.destinatario_nombre || !f.destinatario_telefono || !f.direccion_entrega) {
      errores.push({ fila: nroFila, motivo: 'Faltan destinatario, teléfono o dirección' });
      continue;
    }

    const sede = String(f.sede_destino || sede_destino_defecto).trim().toUpperCase();
    if (!['JULIACA', 'AZANGARO', 'LAMPA'].includes(sede)) {
      errores.push({ fila: nroFila, motivo: `Sede inválida: ${sede}` });
      continue;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const tarifa = await obtenerTarifa(conn, {
        sede_destino: sede,
        sector_zona: f.sector_entrega || 'URBANO CENTRAL',
        categoria_cliente: categoria,
      });
      const codInterno = generarCodigoInterno();

      const [ins] = await conn.query(
        `INSERT INTO encomiendas (
          codigo_interno, codigo_externo, id_remitente_usuario, id_convenio, id_tarifa,
          remitente_nombre, remitente_telefono, destinatario_nombre, destinatario_dni,
          destinatario_telefono, sede_destino, sector_entrega, direccion_entrega,
          descripcion_contenido, es_contraentrega, monto_producto_cobrar, monto_flete,
          origen_registro, confirmado_agencia, fecha_programada
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE())`,
        [
          codInterno,
          f.codigo_externo || null,
          req.user.id_usuario,
          convId,
          tarifa.id_tarifa,
          f.remitente_nombre || req.user.nombre_completo,
          f.remitente_telefono || req.user.telefono || '951000000',
          String(f.destinatario_nombre).trim(),
          f.destinatario_dni || null,
          String(f.destinatario_telefono).trim(),
          sede,
          f.sector_entrega || 'URBANO CENTRAL',
          String(f.direccion_entrega).trim(),
          f.descripcion_contenido || 'Paquete convenio',
          Number(f.es_contraentrega) ? 1 : 0,
          Number(f.monto_contraentrega ?? f.monto_producto_cobrar) || 0,
          Number(tarifa.precio_flete),
          origen,
          confirmado,
        ]
      );

      if (f.sku && convId) {
        const [prodRows] = await conn.query(
          `SELECT id_producto FROM inventario_productos WHERE id_convenio = ? AND UPPER(sku) = ? LIMIT 1`,
          [convId, String(f.sku).trim().toUpperCase()]
        );
        if (prodRows.length > 0) {
          await reservarStockConvenio(conn, ins.insertId, [
            { id_producto: prodRows[0].id_producto, cantidad: Number(f.cantidad) || 1 },
          ]);
        }
      }

      await conn.commit();
      guardados.push({ fila: nroFila, codigo_interno: codInterno });
    } catch (err) {
      await conn.rollback();
      errores.push({ fila: nroFila, motivo: err.message });
    } finally {
      conn.release();
    }
  }

  return res.json({
    ok: true,
    total_procesados: filas.length,
    total_guardados: guardados.length,
    total_errores: errores.length,
    guardados,
    errores,
  });
}

async function anularEncomienda(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    const { estado = 'ANULADO' } = req.body;
    const estadoValido = estado === 'DEVUELTO_ORIGEN' ? 'DEVUELTO_ORIGEN' : 'ANULADO';

    await conn.beginTransaction();
    const [rows] = await conn.query(`SELECT * FROM encomiendas WHERE id_encomienda = ? FOR UPDATE`, [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: 'Encomienda no encontrada' });
    }

    await conn.query(`UPDATE encomiendas SET estado_actual = ? WHERE id_encomienda = ?`, [estadoValido, id]);
    await liberarStockReservado(conn, id);
    await conn.commit();
    emitirActualizacion({ tipo: 'ENCOMIENDA_ANULADA', id_encomienda: Number(id), estado: estadoValido });
    return res.json({ ok: true, message: `Pedido marcado como ${estadoValido} y stock liberado` });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
}

async function escanearEtapa(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { codigo, etapa, sede_operacion = 'JULIACA', observacion } = req.body;
    if (!codigo || !etapa) {
      return res.status(400).json({ ok: false, message: 'Código y etapa son obligatorios' });
    }

    const codLimpio = String(codigo).trim();
    const [encRows] = await conn.query(
      `SELECT * FROM encomiendas WHERE codigo_interno = ? OR codigo_externo = ? LIMIT 1`,
      [codLimpio, codLimpio]
    );

    if (encRows.length === 0) {
      return res.status(404).json({ ok: false, codigo_error: 'NO_ENCONTRADO', message: 'Código no registrado en el sistema' });
    }

    const enc = encRows[0];

    // Bloqueo de retroceso de etapas o paquetes ya finalizados
    const ordenActual = ORDEN_ESTADO_ACTUAL[enc.estado_actual] ?? 0;
    const ordenSolicitado = ORDEN_ETAPAS[etapa] ?? 1;

    if (ordenActual >= 6) {
      return res.status(409).json({
        ok: false,
        codigo_error: 'ESTADO_FINAL',
        message: `Bloqueado: el paquete ${enc.codigo_interno} ya está en estado final (${enc.estado_actual})`,
      });
    }

    if (ordenSolicitado < ordenActual) {
      return res.status(409).json({
        ok: false,
        codigo_error: 'RETROCESO_ETAPA',
        message: `Bloqueo de retroceso: el paquete ya está en ${enc.estado_actual} y no puede retroceder a ${etapa}`,
      });
    }

    await conn.beginTransaction();

    await conn.query(
      `INSERT INTO trazabilidad_escaneos (id_encomienda, id_usuario, etapa, sede_operacion, observacion)
       VALUES (?, ?, ?, ?, ?)`,
      [enc.id_encomienda, req.user.id_usuario, etapa, sede_operacion, observacion || null]
    );

    const mapaEstado = {
      ADMISION_ALMACEN: 'EN_ALMACEN_ORIGEN',
      DESPACHO_INTERPROVINCIAL: 'EN_TRANSITO_SEDE',
      ARRIBO_SEDE: 'EN_ALMACEN_DESTINO',
      SALIDA_RUTA: 'EN_CAMINO',
      RETORNO_ALMACEN: 'INCIDENCIA_REPROGRAMADO',
    };

    const nuevoEstado = mapaEstado[etapa] || enc.estado_actual;
    await conn.query(`UPDATE encomiendas SET estado_actual = ?, confirmado_agencia = 1 WHERE id_encomienda = ?`, [
      nuevoEstado,
      enc.id_encomienda,
    ]);

    await conn.commit();
    emitirActualizacion({ tipo: 'ESCANEO_ETAPA', id_encomienda: enc.id_encomienda, etapa, estado: nuevoEstado });
    return res.json({
      ok: true,
      codigo_interno: enc.codigo_interno,
      destinatario_nombre: enc.destinatario_nombre,
      sede_destino: enc.sede_destino,
      nuevo_estado: nuevoEstado,
      message: `Escaneo registrado (${etapa}) sin duplicados`,
    });
  } catch (error) {
    await conn.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        ok: false,
        codigo_error: 'ESCANEADO_DUPLICADO',
        message: 'Alerta: este paquete ya fue escaneado previamente en esta etapa',
      });
    }
    next(error);
  } finally {
    conn.release();
  }
}

async function listarInventario(req, res, next) {
  try {
    const { id_convenio } = req.query;
    let sql = `
      SELECT p.*, c.nombre_comercial, c.ruc
      FROM inventario_productos p
      INNER JOIN convenios c ON c.id_convenio = p.id_convenio
      WHERE 1=1
    `;
    const params = [];

    if (req.user.rol === 'CONVENIO' || req.user.rol === 'CORPORATIVO') {
      const conv = await getConvenioIdDeUsuario(req.user.id_usuario);
      if (!conv) return res.json({ ok: true, productos: [] });
      sql += ' AND p.id_convenio = ?';
      params.push(conv.id_convenio);
    } else if (id_convenio) {
      sql += ' AND p.id_convenio = ?';
      params.push(id_convenio);
    }

    sql += ' ORDER BY p.id_producto DESC';
    const [productos] = await pool.query(sql, params);
    return res.json({ ok: true, productos });
  } catch (error) {
    next(error);
  }
}

async function registrarLoteInventario(req, res, next) {
  try {
    let { id_convenio, sku, nombre_producto, cantidad_apta = 0, cantidad_danada = 0, bolsas_marca = 0 } = req.body;
    if (req.user.rol === 'CONVENIO' || req.user.rol === 'CORPORATIVO') {
      const conv = await getConvenioIdDeUsuario(req.user.id_usuario);
      if (conv) id_convenio = conv.id_convenio;
    }

    if (!id_convenio || !sku || !nombre_producto) {
      return res.status(400).json({ ok: false, message: 'Convenio, SKU y nombre de producto son obligatorios' });
    }

    await pool.query(
      `INSERT INTO inventario_productos (id_convenio, sku, nombre_producto, stock_disponible, stock_danado, bolsas_marca)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         nombre_producto = VALUES(nombre_producto),
         stock_disponible = stock_disponible + VALUES(stock_disponible),
         stock_danado = stock_danado + VALUES(stock_danado),
         bolsas_marca = bolsas_marca + VALUES(bolsas_marca)`,
      [
        id_convenio,
        String(sku).trim().toUpperCase(),
        String(nombre_producto).trim(),
        Number(cantidad_apta) || 0,
        Number(cantidad_danada) || 0,
        Number(bolsas_marca) || 0,
      ]
    );

    return res.status(201).json({ ok: true, message: 'Lote agregado al inventario del convenio' });
  } catch (error) {
    next(error);
  }
}

async function listarValijas(req, res, next) {
  try {
    const [valijas] = await pool.query(`SELECT * FROM valijas ORDER BY id_valija DESC LIMIT 60`);
    const [items] = await pool.query(
      `SELECT vi.*, e.codigo_interno, e.destinatario_nombre, e.sede_destino
       FROM valija_items vi
       INNER JOIN encomiendas e ON e.id_encomienda = vi.id_encomienda`
    );
    const map = {};
    for (const it of items) {
      if (!map[it.id_valija]) map[it.id_valija] = [];
      map[it.id_valija].push(it);
    }
    return res.json({
      ok: true,
      valijas: valijas.map((v) => ({ ...v, items: map[v.id_valija] || [] })),
    });
  } catch (error) {
    next(error);
  }
}

async function crearValija(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { codigo_valija, guia_remision, sede_origen = 'JULIACA', sede_destino = 'AZANGARO', ids_encomiendas = [] } = req.body;
    if (!codigo_valija || !Array.isArray(ids_encomiendas) || ids_encomiendas.length === 0) {
      return res.status(400).json({ ok: false, message: 'Código de valija y al menos 1 encomienda son obligatorios' });
    }

    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO valijas (codigo_valija, guia_remision, sede_origen, sede_destino, estado, id_usuario_crea)
       VALUES (?, ?, ?, ?, 'DESPACHADA', ?)`,
      [codigo_valija.trim().toUpperCase(), guia_remision || null, sede_origen, sede_destino, req.user.id_usuario]
    );
    for (const idEnc of ids_encomiendas) {
      await conn.query(`INSERT IGNORE INTO valija_items (id_valija, id_encomienda) VALUES (?, ?)`, [
        ins.insertId,
        Number(idEnc),
      ]);
    }
    await conn.commit();
    return res.status(201).json({ ok: true, id_valija: ins.insertId, message: 'Valija creada con sus paquetes' });
  } catch (error) {
    await conn.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'Ese código de valija ya existe' });
    }
    next(error);
  } finally {
    conn.release();
  }
}

async function verificarItemValija(req, res, next) {
  try {
    const { id } = req.params;
    const { codigo } = req.body;
    if (!codigo) return res.status(400).json({ ok: false, message: 'Ingresa o escanea el código del paquete' });

    const [rows] = await pool.query(
      `SELECT vi.id_item, e.codigo_interno
       FROM valija_items vi
       INNER JOIN encomiendas e ON e.id_encomienda = vi.id_encomienda
       WHERE vi.id_valija = ? AND (e.codigo_interno = ? OR e.codigo_externo = ?)
       LIMIT 1`,
      [id, codigo.trim(), codigo.trim()]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: 'El paquete escaneado no pertenece a esta valija' });
    }

    await pool.query(
      `UPDATE valija_items SET verificado = 1, fecha_verificacion = NOW() WHERE id_item = ?`,
      [rows[0].id_item]
    );

    const [[pend]] = await pool.query(
      `SELECT COUNT(*) AS faltantes FROM valija_items WHERE id_valija = ? AND verificado = 0`,
      [id]
    );
    if (Number(pend.faltantes) === 0) {
      await pool.query(`UPDATE valijas SET estado = 'VERIFICADA' WHERE id_valija = ?`, [id]);
    }

    return res.json({ ok: true, message: `Paquete ${rows[0].codigo_interno} verificado en valija` });
  } catch (error) {
    next(error);
  }
}

async function obtenerReporteConvenio(req, res, next) {
  try {
    let { convenioId, desde, hasta } = req.query;
    let convenioInfo = null;

    if (req.user.rol === 'CONVENIO' || req.user.rol === 'CORPORATIVO') {
      const conv = await getConvenioIdDeUsuario(req.user.id_usuario);
      if (!conv) return res.status(404).json({ ok: false, message: 'Convenio no asociado' });
      convenioId = conv.id_convenio;
      convenioInfo = conv;
    } else if (convenioId) {
      const [cRows] = await pool.query(`SELECT * FROM convenios WHERE id_convenio = ? LIMIT 1`, [convenioId]);
      convenioInfo = cRows[0] || null;
    }

    let sql = `
      SELECT e.*, c.nombre_comercial AS convenio_nombre, c.razon_social AS convenio_razon, c.ruc AS convenio_ruc
      FROM encomiendas e
      LEFT JOIN convenios c ON c.id_convenio = e.id_convenio
      WHERE 1=1
    `;
    const params = [];
    if (convenioId) {
      sql += ' AND e.id_convenio = ?';
      params.push(convenioId);
    }
    if (desde) {
      sql += ' AND DATE(e.creado_en) >= ?';
      params.push(desde);
    }
    if (hasta) {
      sql += ' AND DATE(e.creado_en) <= ?';
      params.push(hasta);
    }
    sql += ' ORDER BY e.id_encomienda DESC LIMIT 200';

    const [pedidos] = await pool.query(sql, params);
    const ids = pedidos.map((p) => p.id_encomienda);

    let escaneosMap = {};
    let rutasMap = {};
    let evidenciasMap = {};

    if (ids.length > 0) {
      const [escaneos] = await pool.query(
        `SELECT t.*, u.nombre_completo AS usuario_nombre
         FROM trazabilidad_escaneos t
         LEFT JOIN usuarios u ON u.id_usuario = t.id_usuario
         WHERE t.id_encomienda IN (?)
         ORDER BY t.fecha_hora ASC`,
        [ids]
      );
      for (const s of escaneos) {
        if (!escaneosMap[s.id_encomienda]) escaneosMap[s.id_encomienda] = [];
        escaneosMap[s.id_encomienda].push(s);
      }

      const [rutas] = await pool.query(
        `SELECT r.*, u.nombre_completo AS motorizado_nombre
         FROM rutas_motorizado r
         LEFT JOIN usuarios u ON u.id_usuario = r.id_motorizado
         WHERE r.id_encomienda IN (?)
         ORDER BY r.id_ruta ASC`,
        [ids]
      );
      for (const r of rutas) {
        if (!rutasMap[r.id_encomienda]) rutasMap[r.id_encomienda] = [];
        rutasMap[r.id_encomienda].push(r);
      }

      const [evidencias] = await pool.query(
        `SELECT * FROM evidencias_campo WHERE id_encomienda IN (?) ORDER BY fecha_hora ASC`,
        [ids]
      );
      for (const ev of evidencias) {
        if (!evidenciasMap[ev.id_encomienda]) evidenciasMap[ev.id_encomienda] = [];
        evidenciasMap[ev.id_encomienda].push(ev);
      }
    }

    const detallado = pedidos.map((p) => ({
      ...p,
      escaneos: escaneosMap[p.id_encomienda] || [],
      rutas: rutasMap[p.id_encomienda] || [],
      evidencias: evidenciasMap[p.id_encomienda] || [],
    }));

    return res.json({ ok: true, convenio: convenioInfo, pedidos: detallado });
  } catch (error) {
    next(error);
  }
}

module.exports = {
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
};
