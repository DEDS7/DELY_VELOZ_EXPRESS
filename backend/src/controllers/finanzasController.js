const { pool } = require('../config/db');
const { calcularLiquidacionDiaria } = require('../services/liquidacionService');

async function resumenCaja(req, res, next) {
  try {
    const fecha = req.query.fecha || new Date().toISOString().slice(0, 10);
    const [movimientos] = await pool.query(
      `SELECT m.*, e.codigo_interno, u.nombre_completo AS usuario_nombre
       FROM caja_movimientos m
       LEFT JOIN encomiendas e ON e.id_encomienda = m.id_encomienda
       INNER JOIN usuarios u ON u.id_usuario = m.id_usuario_registro
       WHERE DATE(m.fecha_movimiento) = ?
       ORDER BY m.id_movimiento DESC`,
      [fecha]
    );

    const [[totales]] = await pool.query(
      `SELECT
        COALESCE(SUM(CASE WHEN metodo_pago = 'EFECTIVO' AND tipo_movimiento LIKE 'INGRESO%' THEN monto ELSE 0 END), 0) AS efectivo,
        COALESCE(SUM(CASE WHEN metodo_pago <> 'EFECTIVO' AND tipo_movimiento LIKE 'INGRESO%' THEN monto ELSE 0 END), 0) AS digital,
        COALESCE(SUM(CASE WHEN tipo_movimiento LIKE 'EGRESO%' THEN monto ELSE 0 END), 0) AS egresos
       FROM caja_movimientos
       WHERE DATE(fecha_movimiento) = ?`,
      [fecha]
    );

    return res.json({ ok: true, movimientos, totales });
  } catch (error) {
    next(error);
  }
}

async function registrarMovimientoCaja(req, res, next) {
  try {
    const { tipo_movimiento = 'INGRESO_FLETE', metodo_pago = 'EFECTIVO', monto, codigo_operacion_digital } = req.body;
    if (!monto || Number(monto) <= 0) {
      return res.status(400).json({ ok: false, message: 'Monto válido requerido' });
    }
    await pool.query(
      `INSERT INTO caja_movimientos (id_usuario_registro, tipo_movimiento, metodo_pago, monto, codigo_operacion_digital)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id_usuario, tipo_movimiento, metodo_pago, Number(monto), codigo_operacion_digital || null]
    );
    return res.status(201).json({ ok: true, message: 'Movimiento de caja registrado' });
  } catch (error) {
    next(error);
  }
}

async function calcularLiquidacionMotorizado(req, res, next) {
  try {
    const { id_motorizado, fecha, bono_clima = 0 } = req.body;
    const liquidacion = await calcularLiquidacionDiaria({ id_motorizado, fecha, bono_clima });
    return res.json({ ok: true, liquidacion });
  } catch (error) {
    next(error);
  }
}

async function listarGastos(req, res, next) {
  try {
    const [gastos] = await pool.query(
      `SELECT g.*, u.nombre_completo AS motorizado_nombre, u.sede_asignada
       FROM gastos_flota g
       INNER JOIN usuarios u ON u.id_usuario = g.id_motorizado
       ORDER BY g.id_gasto DESC LIMIT 100`
    );
    return res.json({ ok: true, gastos });
  } catch (error) {
    next(error);
  }
}

async function aprobarRechazarGasto(req, res, next) {
  try {
    const { id } = req.params;
    const { estado_aprobacion } = req.body;
    if (!['APROBADO', 'RECHAZADO', 'PENDIENTE'].includes(estado_aprobacion)) {
      return res.status(400).json({ ok: false, message: 'Estado de aprobación inválido' });
    }
    await pool.query(`UPDATE gastos_flota SET estado_aprobacion = ? WHERE id_gasto = ?`, [estado_aprobacion, id]);
    return res.json({ ok: true, message: `Gasto marcado como ${estado_aprobacion}` });
  } catch (error) {
    next(error);
  }
}

async function listarBonosClima(req, res, next) {
  try {
    const [bonos] = await pool.query(`SELECT * FROM bonos_clima_sede ORDER BY sede ASC`);
    return res.json({ ok: true, bonos });
  } catch (error) {
    next(error);
  }
}

async function actualizarBonoClima(req, res, next) {
  try {
    const sede = String(req.params.sede || '').toUpperCase();
    const { activo, monto_bono, motivo } = req.body;
    await pool.query(
      `UPDATE bonos_clima_sede
       SET activo = ?, monto_bono = COALESCE(?, monto_bono), motivo = COALESCE(?, motivo)
       WHERE sede = ?`,
      [activo ? 1 : 0, monto_bono !== undefined ? Number(monto_bono) : null, motivo || null, sede]
    );
    return res.json({ ok: true, message: `Bono clima de ${sede} actualizado` });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  resumenCaja,
  registrarMovimientoCaja,
  calcularLiquidacionMotorizado,
  listarGastos,
  aprobarRechazarGasto,
  listarBonosClima,
  actualizarBonoClima,
};
