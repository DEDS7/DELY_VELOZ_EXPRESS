const { pool } = require('../config/db');

/**
 * Obtiene la tarifa aplicable según sede, sector y categoría del cliente.
 * Si no existe coincidencia exacta de sector, busca una tarifa general de la sede/categoría
 * o de categoría REGULAR antes de lanzar error.
 */
async function obtenerTarifa(conn, { sede_destino, sector_zona = 'URBANO CENTRAL', categoria_cliente = 'REGULAR' }) {
  const db = conn || pool;
  const sede = String(sede_destino || 'JULIACA').trim().toUpperCase();
  const sector = String(sector_zona || 'URBANO CENTRAL').trim().toUpperCase();
  const categoria = String(categoria_cliente || 'REGULAR').trim().toUpperCase();

  // 1. Coincidencia exacta
  const [exacta] = await db.query(
    `SELECT * FROM tarifas_sede
     WHERE sede_destino = ? AND UPPER(sector_zona) = ? AND categoria_cliente = ? AND activo = 1
     LIMIT 1`,
    [sede, sector, categoria]
  );
  if (exacta.length > 0) return exacta[0];

  // 2. Misma sede y categoría (cualquier sector)
  const [porCategoria] = await db.query(
    `SELECT * FROM tarifas_sede
     WHERE sede_destino = ? AND categoria_cliente = ? AND activo = 1
     ORDER BY id_tarifa ASC LIMIT 1`,
    [sede, categoria]
  );
  if (porCategoria.length > 0) return porCategoria[0];

  // 3. Misma sede categoría REGULAR
  const [porSede] = await db.query(
    `SELECT * FROM tarifas_sede
     WHERE sede_destino = ? AND activo = 1
     ORDER BY id_tarifa ASC LIMIT 1`,
    [sede]
  );
  if (porSede.length > 0) return porSede[0];

  // 4. Fallback creando tarifa base si la tabla está vacía para esa sede
  const preciosBase = { JULIACA: 10.0, AZANGARO: 15.0, LAMPA: 14.0 };
  const precio = preciosBase[sede] || 12.0;
  const [ins] = await db.query(
    `INSERT INTO tarifas_sede (sede_destino, sector_zona, categoria_cliente, precio_flete, puntos_entrega, activo)
     VALUES (?, ?, ?, ?, 10, 1)`,
    [sede, sector, categoria, precio]
  );
  return {
    id_tarifa: ins.insertId,
    sede_destino: sede,
    sector_zona: sector,
    categoria_cliente: categoria,
    precio_flete: precio,
    puntos_entrega: 10,
    activo: 1,
  };
}

/**
 * Reserva stock disponible del convenio al generar un pedido con productos en almacén.
 */
async function reservarStockConvenio(conn, idEncomienda, itemsStock = []) {
  if (!Array.isArray(itemsStock) || itemsStock.length === 0) return;

  for (const item of itemsStock) {
    const idProducto = Number(item.id_producto);
    const cantidad = Number(item.cantidad || 0);
    if (!idProducto || cantidad <= 0) continue;

    const [rows] = await conn.query(
      `SELECT id_producto, nombre_producto, stock_disponible
       FROM inventario_productos
       WHERE id_producto = ?
       FOR UPDATE`,
      [idProducto]
    );

    if (rows.length === 0) {
      throw Object.assign(new Error(`Producto de inventario #${idProducto} no encontrado`), { status: 404 });
    }

    const prod = rows[0];
    if (Number(prod.stock_disponible) < cantidad) {
      throw Object.assign(
        new Error(`Stock insuficiente para ${prod.nombre_producto} (disponible: ${prod.stock_disponible})`),
        { status: 400 }
      );
    }

    await conn.query(
      `UPDATE inventario_productos
       SET stock_disponible = stock_disponible - ?,
           stock_reservado = stock_reservado + ?
       WHERE id_producto = ?`,
      [cantidad, cantidad, idProducto]
    );

    await conn.query(
      `INSERT INTO detalle_encomienda_stock (id_encomienda, id_producto, cantidad)
       VALUES (?, ?, ?)`,
      [idEncomienda, idProducto, cantidad]
    );
  }
}

/**
 * Confirma la salida definitiva del stock reservado cuando el pedido es entregado.
 */
async function confirmarDescuentoStock(conn, idEncomienda) {
  const [detalles] = await conn.query(
    `SELECT id_producto, cantidad FROM detalle_encomienda_stock WHERE id_encomienda = ?`,
    [idEncomienda]
  );

  for (const det of detalles) {
    await conn.query(
      `UPDATE inventario_productos
       SET stock_reservado = GREATEST(0, stock_reservado - ?)
       WHERE id_producto = ?`,
      [det.cantidad, det.id_producto]
    );
  }
}

/**
 * Libera stock reservado y lo devuelve a disponible cuando un pedido se anula o devuelve.
 */
async function liberarStockReservado(conn, idEncomienda) {
  const [detalles] = await conn.query(
    `SELECT id_producto, cantidad FROM detalle_encomienda_stock WHERE id_encomienda = ?`,
    [idEncomienda]
  );

  for (const det of detalles) {
    await conn.query(
      `UPDATE inventario_productos
       SET stock_disponible = stock_disponible + ?,
           stock_reservado = GREATEST(0, stock_reservado - ?)
       WHERE id_producto = ?`,
      [det.cantidad, det.cantidad, det.id_producto]
    );
  }
}

module.exports = {
  obtenerTarifa,
  reservarStockConvenio,
  confirmarDescuentoStock,
  liberarStockReservado,
};
