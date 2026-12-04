const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

async function addColumnIfMissing(table, column, definition) {
  const [cols] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  if (cols.length === 0) {
    await pool.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

async function ensureSchemaAndDirs() {
  const dirs = [
    path.join(__dirname, '../../uploads/evidencias'),
    path.join(__dirname, '../../uploads/gastos'),
  ];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  // 1. Tabla caché RENIEC / SUNAT
  await pool.query(`
    CREATE TABLE IF NOT EXISTS consultas_api_cache (
      id_cache INT AUTO_INCREMENT PRIMARY KEY,
      tipo_doc ENUM('DNI','RUC') NOT NULL,
      numero_doc VARCHAR(15) NOT NULL,
      respuesta_json JSON NOT NULL,
      actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uk_tipo_numero (tipo_doc, numero_doc)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 2. Solicitudes públicas de Convenio
  await pool.query(`
    CREATE TABLE IF NOT EXISTS solicitudes_convenio (
      id_solicitud INT AUTO_INCREMENT PRIMARY KEY,
      ruc VARCHAR(11) DEFAULT NULL,
      razon_social VARCHAR(180) NOT NULL,
      nombre_comercial VARCHAR(150) NOT NULL,
      contacto_nombre VARCHAR(150) NOT NULL,
      telefono VARCHAR(20) NOT NULL,
      email VARCHAR(120) NOT NULL,
      volumen_estimado VARCHAR(60) DEFAULT NULL,
      observacion VARCHAR(255) DEFAULT NULL,
      estado ENUM('PENDIENTE','APROBADA','RECHAZADA') NOT NULL DEFAULT 'PENDIENTE',
      creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 3. Roles personalizados
  await pool.query(`
    CREATE TABLE IF NOT EXISTS roles_personalizados (
      id_rol INT AUTO_INCREMENT PRIMARY KEY,
      nombre_rol VARCHAR(80) NOT NULL UNIQUE,
      rol_base ENUM('SUPERADMIN','CENTRAL','ALMACEN','CAJA','MOTORIZADO','CONVENIO','CORPORATIVO','PERSONA') NOT NULL DEFAULT 'CENTRAL',
      descripcion VARCHAR(200) DEFAULT NULL,
      permisos_json JSON NOT NULL,
      creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 4. Bonos clima por sede
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bonos_clima_sede (
      sede ENUM('JULIACA','AZANGARO','LAMPA') PRIMARY KEY,
      activo TINYINT(1) NOT NULL DEFAULT 0,
      monto_bono DECIMAL(10,2) NOT NULL DEFAULT 5.00,
      motivo VARCHAR(150) DEFAULT 'Lluvia / Clima adverso',
      actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    INSERT IGNORE INTO bonos_clima_sede (sede, activo, monto_bono, motivo) VALUES
    ('JULIACA', 0, 5.00, 'Lluvia / Clima adverso en Juliaca'),
    ('AZANGARO', 0, 6.00, 'Lluvia / Helada en Azángaro'),
    ('LAMPA', 0, 6.00, 'Lluvia / Helada en Lampa')
  `);

  // 5. Valijas / Shippers
  await pool.query(`
    CREATE TABLE IF NOT EXISTS valijas (
      id_valija INT AUTO_INCREMENT PRIMARY KEY,
      codigo_valija VARCHAR(40) NOT NULL UNIQUE,
      guia_remision VARCHAR(60) DEFAULT NULL,
      sede_origen ENUM('JULIACA','AZANGARO','LAMPA') NOT NULL DEFAULT 'JULIACA',
      sede_destino ENUM('JULIACA','AZANGARO','LAMPA') NOT NULL DEFAULT 'AZANGARO',
      estado ENUM('ABIERTA','DESPACHADA','VERIFICADA') NOT NULL DEFAULT 'ABIERTA',
      id_usuario_crea INT NOT NULL,
      creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS valija_items (
      id_item INT AUTO_INCREMENT PRIMARY KEY,
      id_valija INT NOT NULL,
      id_encomienda INT NOT NULL,
      verificado TINYINT(1) NOT NULL DEFAULT 0,
      fecha_verificacion TIMESTAMP NULL DEFAULT NULL,
      UNIQUE KEY uk_valija_enc (id_valija, id_encomienda),
      CONSTRAINT fk_vi_valija FOREIGN KEY (id_valija) REFERENCES valijas(id_valija) ON DELETE CASCADE,
      CONSTRAINT fk_vi_enc FOREIGN KEY (id_encomienda) REFERENCES encomiendas(id_encomienda) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 6. Ampliar enums y columnas existentes de forma segura
  try {
    await pool.query(`ALTER TABLE usuarios MODIFY COLUMN tipo_documento ENUM('DNI','RUC','CE','PASAPORTE') NOT NULL DEFAULT 'DNI'`);
  } catch { /* ignorar si ya coincide */ }

  try {
    await pool.query(`ALTER TABLE convenios MODIFY COLUMN ruc VARCHAR(11) NULL`);
  } catch { /* ignorar */ }

  try {
    await pool.query(`ALTER TABLE gastos_flota MODIFY COLUMN concepto ENUM('COMBUSTIBLE','MANTENIMIENTO','ALMUERZO','OTRO') NOT NULL DEFAULT 'COMBUSTIBLE'`);
  } catch { /* ignorar */ }

  await addColumnIfMissing('usuarios', 'sede_asignada', "ENUM('TODAS','JULIACA','AZANGARO','LAMPA') NOT NULL DEFAULT 'JULIACA'");
  await addColumnIfMissing('usuarios', 'sedes_autorizadas', "VARCHAR(100) NOT NULL DEFAULT 'JULIACA'");

  await addColumnIfMissing('encomiendas', 'origen_registro', "ENUM('AGENCIA','CONVENIO','CLIENTE') NOT NULL DEFAULT 'AGENCIA'");
  await addColumnIfMissing('encomiendas', 'confirmado_agencia', 'TINYINT(1) NOT NULL DEFAULT 1');
  await addColumnIfMissing('encomiendas', 'peso_kg', 'DECIMAL(6,2) NOT NULL DEFAULT 1.00');
  await addColumnIfMissing('encomiendas', 'tamano_paquete', "ENUM('SOBRE','PEQUENO','MEDIANO','GRANDE') NOT NULL DEFAULT 'MEDIANO'");
  await addColumnIfMissing('encomiendas', 'ubigeo_sector', 'VARCHAR(80) DEFAULT NULL');

  await addColumnIfMissing('inventario_productos', 'bolsas_marca', 'INT NOT NULL DEFAULT 0');

  await addColumnIfMissing('rutas_motorizado', 'es_fuera_horario', 'TINYINT(1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('rutas_motorizado', 'motivo_ajuste', 'VARCHAR(200) DEFAULT NULL');
}

module.exports = { ensureSchemaAndDirs };
