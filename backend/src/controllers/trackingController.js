const { pool } = require('../config/db');

async function consultarTracking(req, res, next) {
  try {
    const codigo = (req.params.codigo || req.query.codigo || '').trim();
    if (!codigo) {
      return res.status(400).json({ ok: false, message: 'Ingresa un código de seguimiento' });
    }

    const [rows] = await pool.query(
      `SELECT e.id_encomienda, e.codigo_interno, e.codigo_externo,
              e.destinatario_nombre, e.sede_destino, e.sector_entrega,
              e.descripcion_contenido, e.es_contraentrega, e.monto_producto_cobrar,
              e.monto_flete, e.estado_actual, e.intentos_visita, e.fecha_programada, e.creado_en,
              c.nombre_comercial AS convenio_nombre
       FROM encomiendas e
       LEFT JOIN convenios c ON c.id_convenio = e.id_convenio
       WHERE e.codigo_interno = ? OR e.codigo_externo = ?
       ORDER BY e.id_encomienda DESC
       LIMIT 1`,
      [codigo, codigo]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        ok: false,
        message: 'No se encontró ningún envío con ese código interno o externo',
      });
    }

    const pedido = rows[0];

    const [historial] = await pool.query(
      `SELECT etapa, sede_operacion, observacion, fecha_hora
       FROM trazabilidad_escaneos
       WHERE id_encomienda = ?
       ORDER BY fecha_hora ASC`,
      [pedido.id_encomienda]
    );

    const [visitas] = await pool.query(
      `SELECT tipo_cierre, motivo_incidencia, fecha_hora
       FROM evidencias_campo
       WHERE id_encomienda = ?
       ORDER BY fecha_hora ASC`,
      [pedido.id_encomienda]
    );

    return res.json({
      ok: true,
      pedido,
      historial,
      visitas,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { consultarTracking };
