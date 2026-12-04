CREATE DATABASE IF NOT EXISTS bd_delyveloz
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE bd_delyveloz;

-- 1. USUARIOS Y ROLES (Internos, Convenios y Personas)
CREATE TABLE usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    nombre_completo VARCHAR(150) NOT NULL,
    tipo_documento ENUM('DNI', 'RUC') NOT NULL DEFAULT 'DNI',
    numero_documento VARCHAR(15) NOT NULL UNIQUE,
    telefono VARCHAR(20) NOT NULL,
    email VARCHAR(120) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('SUPERADMIN', 'CENTRAL', 'ALMACEN', 'CAJA', 'MOTORIZADO', 'CONVENIO', 'CORPORATIVO', 'PERSONA') NOT NULL,
    modalidad_flota ENUM('NO_APLICA', 'FIJO', 'COMISION_70_30') NOT NULL DEFAULT 'NO_APLICA',
    sueldo_base DECIMAL(10,2) DEFAULT 0.00,
    puntos_acumulados INT DEFAULT 0,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. PERMISOS GRANULARES POR CASILLAS (Intranet)
CREATE TABLE permisos_usuario (
    id_permiso INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    modulo VARCHAR(50) NOT NULL,
    puede_ver TINYINT(1) NOT NULL DEFAULT 0,
    puede_crear TINYINT(1) NOT NULL DEFAULT 0,
    puede_editar TINYINT(1) NOT NULL DEFAULT 0,
    puede_eliminar TINYINT(1) NOT NULL DEFAULT 0,
    UNIQUE KEY uk_usuario_modulo (id_usuario, modulo),
    CONSTRAINT fk_permisos_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. CONVENIOS COMERCIALES (Marcas Nacionales y Locales)
CREATE TABLE convenios (
    id_convenio INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL UNIQUE,
    ruc VARCHAR(11) NOT NULL UNIQUE,
    razon_social VARCHAR(180) NOT NULL,
    nombre_comercial VARCHAR(150) NOT NULL,
    categoria_tarifa ENUM('A', 'B', 'C') NOT NULL DEFAULT 'B',
    maneja_stock_almacen TINYINT(1) NOT NULL DEFAULT 0,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_convenio_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 4. TARIFARIO POR SEDE Y CATEGORÍA (Juliaca, Azángaro, Lampa)
CREATE TABLE tarifas_sede (
    id_tarifa INT AUTO_INCREMENT PRIMARY KEY,
    sede_destino ENUM('JULIACA', 'AZANGARO', 'LAMPA') NOT NULL,
    sector_zona VARCHAR(100) NOT NULL DEFAULT 'URBANO CENTRAL',
    categoria_cliente ENUM('REGULAR', 'A', 'B', 'C', 'CORPORATIVO') NOT NULL,
    precio_flete DECIMAL(10,2) NOT NULL,
    puntos_entrega INT NOT NULL DEFAULT 10,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uk_sede_sector_cat (sede_destino, sector_zona, categoria_cliente)
) ENGINE=InnoDB;

-- 5. INVENTARIO DE MERCADERÍA SUELTA POR CONVENIO
CREATE TABLE inventario_productos (
    id_producto INT AUTO_INCREMENT PRIMARY KEY,
    id_convenio INT NOT NULL,
    sku VARCHAR(50) NOT NULL,
    nombre_producto VARCHAR(150) NOT NULL,
    stock_disponible INT NOT NULL DEFAULT 0,
    stock_reservado INT NOT NULL DEFAULT 0,
    stock_danado INT NOT NULL DEFAULT 0,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_convenio_sku (id_convenio, sku),
    CONSTRAINT fk_producto_convenio FOREIGN KEY (id_convenio) REFERENCES convenios(id_convenio) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. ENCOMIENDAS Y PEDIDOS (Núcleo operativo)
CREATE TABLE encomiendas (
    id_encomienda INT AUTO_INCREMENT PRIMARY KEY,
    codigo_interno VARCHAR(25) NOT NULL UNIQUE,
    codigo_externo VARCHAR(60) NULL,
    id_remitente_usuario INT NULL,
    id_convenio INT NULL,
    id_tarifa INT NOT NULL,
    remitente_nombre VARCHAR(150) NOT NULL,
    remitente_telefono VARCHAR(20) NOT NULL,
    destinatario_nombre VARCHAR(150) NOT NULL,
    destinatario_dni VARCHAR(15) NULL,
    destinatario_telefono VARCHAR(20) NOT NULL,
    sede_destino ENUM('JULIACA', 'AZANGARO', 'LAMPA') NOT NULL,
    sector_entrega VARCHAR(100) NOT NULL,
    direccion_entrega VARCHAR(255) NOT NULL,
    referencia_direccion VARCHAR(255) NULL,
    descripcion_contenido VARCHAR(255) NOT NULL,
    es_contraentrega TINYINT(1) NOT NULL DEFAULT 0,
    monto_producto_cobrar DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    monto_flete DECIMAL(10,2) NOT NULL,
    quien_paga_flete ENUM('REMITENTE', 'DESTINATARIO') NOT NULL DEFAULT 'DESTINATARIO',
    estado_actual ENUM(
        'REGISTRADO',
        'EN_ALMACEN_ORIGEN',
        'EN_TRANSITO_SEDE',
        'EN_ALMACEN_DESTINO',
        'ASIGNADO_RUTA',
        'EN_CAMINO',
        'ENTREGADO',
        'INCIDENCIA_REPROGRAMADO',
        'DEVUELTO_ORIGEN',
        'ANULADO'
    ) NOT NULL DEFAULT 'REGISTRADO',
    intentos_visita TINYINT UNSIGNED NOT NULL DEFAULT 0,
    fecha_programada DATE NOT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_codigo_externo (codigo_externo),
    INDEX idx_estado_sede (estado_actual, sede_destino),
    CONSTRAINT fk_enc_remitente FOREIGN KEY (id_remitente_usuario) REFERENCES usuarios(id_usuario),
    CONSTRAINT fk_enc_convenio FOREIGN KEY (id_convenio) REFERENCES convenios(id_convenio),
    CONSTRAINT fk_enc_tarifa FOREIGN KEY (id_tarifa) REFERENCES tarifas_sede(id_tarifa)
) ENGINE=InnoDB;

-- 7. DETALLE DE PRODUCTOS DESCONTADOS DEL STOCK DEL CONVENIO
CREATE TABLE detalle_encomienda_stock (
    id_detalle INT AUTO_INCREMENT PRIMARY KEY,
    id_encomienda INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad INT NOT NULL,
    CONSTRAINT fk_det_encomienda FOREIGN KEY (id_encomienda) REFERENCES encomiendas(id_encomienda) ON DELETE CASCADE,
    CONSTRAINT fk_det_producto FOREIGN KEY (id_producto) REFERENCES inventario_productos(id_producto) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 8. TRAZABILIDAD DE ESCANEOS POR ETAPA (Con bloqueo antiduplicados)
CREATE TABLE trazabilidad_escaneos (
    id_escaneo INT AUTO_INCREMENT PRIMARY KEY,
    id_encomienda INT NOT NULL,
    id_usuario INT NOT NULL,
    etapa ENUM('ADMISION_ALMACEN', 'DESPACHO_INTERPROVINCIAL', 'ARRIBO_SEDE', 'SALIDA_RUTA', 'RETORNO_ALMACEN') NOT NULL,
    sede_operacion ENUM('JULIACA', 'AZANGARO', 'LAMPA') NOT NULL,
    observacion VARCHAR(200) NULL,
    fecha_hora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_encomienda_etapa_unica (id_encomienda, etapa),
    CONSTRAINT fk_esc_encomienda FOREIGN KEY (id_encomienda) REFERENCES encomiendas(id_encomienda) ON DELETE CASCADE,
    CONSTRAINT fk_esc_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
) ENGINE=InnoDB;

-- 9. RUTAS ASIGNADAS A MOTORIZADOS Y AUDITORÍA DE LLAMADAS
CREATE TABLE rutas_motorizado (
    id_ruta INT AUTO_INCREMENT PRIMARY KEY,
    id_encomienda INT NOT NULL,
    id_motorizado INT NOT NULL,
    fecha_asignacion DATE NOT NULL,
    orden_reparto INT DEFAULT 1,
    llamada_previa_realizada TINYINT(1) NOT NULL DEFAULT 0,
    hora_llamada_previa DATETIME NULL,
    ultima_latitud DECIMAL(10,7) NULL,
    ultima_longitud DECIMAL(10,7) NULL,
    estado_asignacion ENUM('ACTIVA', 'COMPLETADA', 'FALLIDA') NOT NULL DEFAULT 'ACTIVA',
    CONSTRAINT fk_ruta_encomienda FOREIGN KEY (id_encomienda) REFERENCES encomiendas(id_encomienda) ON DELETE CASCADE,
    CONSTRAINT fk_ruta_motorizado FOREIGN KEY (id_motorizado) REFERENCES usuarios(id_usuario)
) ENGINE=InnoDB;

-- 10. EVIDENCIAS FOTOGRÁFICAS GEOLOCALIZADAS (Mínimo 2 fotos por cierre)
CREATE TABLE evidencias_campo (
    id_evidencia INT AUTO_INCREMENT PRIMARY KEY,
    id_ruta INT NOT NULL,
    id_encomienda INT NOT NULL,
    tipo_cierre ENUM('ENTREGA_EXITOSA', 'VISITA_FALLIDA') NOT NULL,
    motivo_incidencia VARCHAR(200) NULL,
    foto_1_url VARCHAR(255) NOT NULL,
    foto_2_url VARCHAR(255) NOT NULL,
    latitud_captura DECIMAL(10,7) NOT NULL,
    longitud_captura DECIMAL(10,7) NOT NULL,
    fecha_hora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_evid_ruta FOREIGN KEY (id_ruta) REFERENCES rutas_motorizado(id_ruta) ON DELETE CASCADE,
    CONSTRAINT fk_evid_encomienda FOREIGN KEY (id_encomienda) REFERENCES encomiendas(id_encomienda) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. MOVIMIENTOS DE CAJA DIARIA (Efectivo vs Yape/Plin)
CREATE TABLE caja_movimientos (
    id_movimiento INT AUTO_INCREMENT PRIMARY KEY,
    id_encomienda INT NULL,
    id_usuario_registro INT NOT NULL,
    tipo_movimiento ENUM('INGRESO_FLETE', 'INGRESO_CONTRAENTREGA', 'EGRESO_LIQUIDACION_CONVENIO', 'EGRESO_OPERATIVO') NOT NULL,
    metodo_pago ENUM('EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA') NOT NULL,
    monto DECIMAL(10,2) NOT NULL,
    codigo_operacion_digital VARCHAR(60) NULL,
    fecha_movimiento TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_caja_encomienda FOREIGN KEY (id_encomienda) REFERENCES encomiendas(id_encomienda),
    CONSTRAINT fk_caja_usuario FOREIGN KEY (id_usuario_registro) REFERENCES usuarios(id_usuario)
) ENGINE=InnoDB;

-- 12. GASTOS DE FLOTA CONTRATADA (Combustible/Mantenimiento con factura)
CREATE TABLE gastos_flota (
    id_gasto INT AUTO_INCREMENT PRIMARY KEY,
    id_motorizado INT NOT NULL,
    concepto ENUM('COMBUSTIBLE', 'MANTENIMIENTO', 'OTRO') NOT NULL,
    numero_comprobante VARCHAR(40) NOT NULL,
    monto DECIMAL(10,2) NOT NULL,
    foto_comprobante_url VARCHAR(255) NOT NULL,
    estado_aprobacion ENUM('PENDIENTE', 'APROBADO', 'RECHAZADO') NOT NULL DEFAULT 'PENDIENTE',
    fecha_gasto DATE NOT NULL,
    CONSTRAINT fk_gasto_motorizado FOREIGN KEY (id_motorizado) REFERENCES usuarios(id_usuario)
) ENGINE=InnoDB;

-- 13. LIQUIDACIONES DE FLOTA Y CONVENIOS
CREATE TABLE liquidaciones (
    id_liquidacion INT AUTO_INCREMENT PRIMARY KEY,
    tipo_liquidacion ENUM('MOTORIZADO', 'CONVENIO') NOT NULL,
    id_usuario_beneficiario INT NOT NULL,
    fecha_corte DATE NOT NULL,
    total_recaudado_efectivo DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_recaudado_digital DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_gastos_descontados DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    bono_clima_meta DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    monto_neto_pagar DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    puntos_ganados INT NOT NULL DEFAULT 0,
    estado_pago ENUM('PENDIENTE', 'LIQUIDADO') NOT NULL DEFAULT 'PENDIENTE',
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_liq_usuario FOREIGN KEY (id_usuario_beneficiario) REFERENCES usuarios(id_usuario)
) ENGINE=InnoDB;

-- ============================================================================
-- DATOS SEMILLA INICIALES (Sedes Juliaca, Azángaro, Lampa y Admin)
-- ============================================================================
INSERT INTO tarifas_sede (sede_destino, sector_zona, categoria_cliente, precio_flete, puntos_entrega) VALUES
('JULIACA', 'URBANO CENTRAL', 'REGULAR', 7.00, 10),
('JULIACA', 'URBANO CENTRAL', 'A', 5.00, 10),
('JULIACA', 'URBANO CENTRAL', 'B', 6.00, 10),
('JULIACA', 'SAN MIGUEL / SALIDAS', 'REGULAR', 8.00, 12),
('JULIACA', 'SAN MIGUEL / SALIDAS', 'A', 6.00, 12),
('AZANGARO', 'CIUDAD AZANGARO', 'REGULAR', 12.00, 20),
('AZANGARO', 'CIUDAD AZANGARO', 'A', 9.00, 20),
('LAMPA', 'CIUDAD LAMPA', 'REGULAR', 12.00, 20),
('LAMPA', 'CIUDAD LAMPA', 'A', 9.00, 20);

-- Usuario Gerencia / SuperAdmin inicial (Contraseña temporal: Admin2026*)
INSERT INTO usuarios (nombre_completo, tipo_documento, numero_documento, telefono, email, password_hash, rol, modalidad_flota)
VALUES ('Eddy Willy Ticona Monzón', 'DNI', '40000001', '951000001', 'gerencia@delyveloz.pe', '$2b$10$8K1p/a0dL1LXMIgoEDFrwOfMQ1/zK5N6L9n2b0z6wG7jG0w2kX5iK', 'SUPERADMIN', 'NO_APLICA');