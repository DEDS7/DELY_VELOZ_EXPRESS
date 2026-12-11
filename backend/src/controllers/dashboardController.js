const { pool } = require('../config/db');

async function getResumen(req, res, next) {
  try {
    const sede = (req.query.sede || 'TODAS').toUpperCase();
    const filtroSede = sede !== 'TODAS' ? ' AND sede_destino = ?' : '';
    const paramsSede = sede !== 'TODAS' ? [sede] : [];

    const [[conteos]] = await pool.query(
      `SELECT
        SUM(CASE WHEN DATE(creado_en) = CURDATE() THEN 1 ELSE 0 END) AS ingresados_hoy,
        SUM(CASE WHEN estado_actual IN ('EN_ALMACEN_ORIGEN','EN_ALMACEN_DESTINO') THEN 1 ELSE 0 END) AS en_almacen,
        SUM(CASE WHEN estado_actual IN ('ASIGNADO_RUTA','EN_CAMINO') THEN 1 ELSE 0 END) AS en_ruta,
        SUM(CASE WHEN estado_actual = 'ENTREGADO' THEN 1 ELSE 0 END) AS entregados,
        SUM(CASE WHEN estado_actual = 'INCIDENCIA_REPROGRAMADO' THEN 1 ELSE 0 END) AS incidencias
       FROM encomiendas
       WHERE 1=1 ${filtroSede}`,
      paramsSede
    );

    const [[caja]] = await pool.query(
      `SELECT
        COALESCE(SUM(CASE WHEN metodo_pago = 'EFECTIVO' AND tipo_movimiento LIKE 'INGRESO%' THEN monto ELSE 0 END), 0) AS recaudacion_efectivo,
        COALESCE(SUM(CASE WHEN metodo_pago <> 'EFECTIVO' AND tipo_movimiento LIKE 'INGRESO%' THEN monto ELSE 0 END), 0) AS recaudacion_digital
       FROM caja_movimientos
       WHERE DATE(fecha_movimiento) = CURDATE()`
    );

    const filtroFlotaSede = sede !== 'TODAS' ? ' AND u.sede_asignada = ?' : '';
    const [flotaActiva] = await pool.query(
      `SELECT u.id_usuario AS id_motorizado, u.nombre_completo,
              u.sede_asignada AS sede,
              COUNT(r.id_ruta) AS pendientes,
              MAX(r.ultima_latitud) AS ultima_latitud,
              MAX(r.ultima_longitud) AS ultima_longitud,
              MAX(r.fecha_asignacion) AS actualizado_en
       FROM rutas_motorizado r
       INNER JOIN usuarios u ON u.id_usuario = r.id_motorizado
       WHERE r.estado_asignacion = 'ACTIVA' ${filtroFlotaSede}
       GROUP BY u.id_usuario, u.nombre_completo, u.sede_asignada`,
      paramsSede
    );

    return res.json({
      ok: true,
      resumen: {
        ingresados_hoy: Number(conteos.ingresados_hoy || 0),
        en_almacen: Number(conteos.en_almacen || 0),
        en_ruta: Number(conteos.en_ruta || 0),
        entregados: Number(conteos.entregados || 0),
        incidencias: Number(conteos.incidencias || 0),
        recaudacion_efectivo: Number(caja.recaudacion_efectivo || 0),
        recaudacion_digital: Number(caja.recaudacion_digital || 0),
        flota_activa: flotaActiva,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { getResumen };