const { pool } = require('../config/db');

async function calcularLiquidacionDiaria({ id_motorizado, fecha, bono_clima = 0 }) {
  const fechaCorte = fecha || new Date().toISOString().slice(0, 10);

  const [uRows] = await pool.query(
    `SELECT id_usuario, nombre_completo, rol, modalidad_flota, sueldo_base, puntos_acumulados
     FROM usuarios
     WHERE id_usuario = ?
     LIMIT 1`,
    [id_motorizado]
  );

  if (uRows.length === 0) {
    throw Object.assign(new Error('Motorizado no encontrado'), { status: 404 });
  }

  const mot = uRows[0];

  const [[entregas]] = await pool.query(
    `SELECT COUNT(*) AS cantidad_entregas,
            COALESCE(SUM(e.monto_flete), 0) AS total_fletes,
            COALESCE(SUM(CASE WHEN r.es_fuera_horario = 1 THEN e.monto_flete ELSE 0 END), 0) AS fletes_fuera_horario,
            COALESCE(SUM(t.puntos_entrega), 0) AS puntos_generados
     FROM rutas_motorizado r
     INNER JOIN encomiendas e ON e.id_encomienda = r.id_encomienda
     LEFT JOIN tarifas_sede t ON t.id_tarifa = e.id_tarifa
     WHERE r.id_motorizado = ?
       AND r.estado_asignacion = 'COMPLETADA'
       AND DATE(r.fecha_asignacion) = ?`,
    [id_motorizado, fechaCorte]
  );

  const [[gastos]] = await pool.query(
    `SELECT COALESCE(SUM(monto), 0) AS total_gastos
     FROM gastos_flota
     WHERE id_motorizado = ?
       AND fecha_gasto = ?
       AND estado_aprobacion <> 'RECHAZADO'`,
    [id_motorizado, fechaCorte]
  );

  const totalFletes = Number(entregas.total_fletes || 0);
  const fletesExtra = Number(entregas.fletes_fuera_horario || 0);
  const totalGastos = Number(gastos.total_gastos || 0);
  const bono = Number(bono_clima || 0);
  const puntosDia = Number(entregas.puntos_generados || 0);

  let pagoMotorizado = 0;
  let comisionExtra = 0;
  let ingresoEmpresa = totalFletes;

  if (mot.modalidad_flota === 'COMISION_70_30') {
    pagoMotorizado = Number((totalFletes * 0.7 + bono).toFixed(2));
    ingresoEmpresa = Number((totalFletes * 0.3 - bono).toFixed(2));
  } else {
    // Contratado (FIJO): sueldo diario base + 70% de entregas fuera de horario + bono clima
    comisionExtra = Number((fletesExtra * 0.7).toFixed(2));
    pagoMotorizado = Number((Number(mot.sueldo_base || 0) / 30 + comisionExtra + bono).toFixed(2));
    ingresoEmpresa = Number((totalFletes - comisionExtra - totalGastos - bono).toFixed(2));
  }

  return {
    motorizado: mot.nombre_completo,
    modalidad_flota: mot.modalidad_flota,
    fecha_corte: fechaCorte,
    cantidad_entregas: Number(entregas.cantidad_entregas || 0),
    total_fletes: totalFletes,
    fletes_fuera_horario: fletesExtra,
    comision_extra: comisionExtra,
    total_gastos: totalGastos,
    bono_clima: bono,
    pago_motorizado: pagoMotorizado,
    ingreso_empresa: ingresoEmpresa,
    puntos_dia: puntosDia,
  };
}

module.exports = { calcularLiquidacionDiaria };
