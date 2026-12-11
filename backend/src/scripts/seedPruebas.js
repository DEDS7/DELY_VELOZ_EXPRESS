require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { ensureSchemaAndDirs } = require('../config/schemaInit');

const MODULOS = ['DASHBOARD', 'COMERCIAL', 'ALMACEN', 'OPERACIONES', 'FINANZAS', 'SEGURIDAD'];

function permisosPorRol(rol) {
  return MODULOS.map((m) => {
    if (rol === 'SUPERADMIN') return [m, 1, 1, 1, 1];
    if (rol === 'ALMACEN') return [m, m === 'ALMACEN' || m === 'DASHBOARD' ? 1 : 0, m === 'ALMACEN' ? 1 : 0, m === 'ALMACEN' ? 1 : 0, 0];
    if (rol === 'CAJA') return [m, m === 'FINANZAS' || m === 'DASHBOARD' ? 1 : 0, m === 'FINANZAS' ? 1 : 0, m === 'FINANZAS' ? 1 : 0, 0];
    if (rol === 'CENTRAL') return [m, m !== 'SEGURIDAD' ? 1 : 0, m !== 'SEGURIDAD' ? 1 : 0, m !== 'SEGURIDAD' ? 1 : 0, 0];
    return [m, 0, 0, 0, 0];
  });
}

async function runSeed() {
  await ensureSchemaAndDirs();

  const passPruebaHash = await bcrypt.hash('Dely2026*', 10);

  // 1. Usuarios representativos + 3 motorizados
  const usuariosSeed = [
    ['Central Operativa Juliaca', 'DNI', '40000002', '951000002', 'central@delyveloz.pe', 'CENTRAL', 'NO_APLICA', 0, 'JULIACA', 'JULIACA,AZANGARO,LAMPA'],
    ['Almacén Central Juliaca', 'DNI', '40000003', '951000003', 'almacen@delyveloz.pe', 'ALMACEN', 'NO_APLICA', 0, 'JULIACA', 'JULIACA'],
    ['Caja Principal Juliaca', 'DNI', '40000004', '951000004', 'caja@delyveloz.pe', 'CAJA', 'NO_APLICA', 0, 'JULIACA', 'JULIACA'],
    ['Carlos Quispe (Moto Fijo Juliaca)', 'DNI', '40000005', '951000005', 'moto.fijo@delyveloz.pe', 'MOTORIZADO', 'FIJO', 1200, 'JULIACA', 'JULIACA'],
    ['Luis Mamani (Moto 70/30 Azángaro)', 'DNI', '40000006', '951000006', 'moto.comision@delyveloz.pe', 'MOTORIZADO', 'COMISION_70_30', 0, 'AZANGARO', 'AZANGARO'],
    ['Marco Condori (Moto Fijo Lampa)', 'DNI', '40000007', '951000007', 'moto.lampa@delyveloz.pe', 'MOTORIZADO', 'FIJO', 1200, 'LAMPA', 'LAMPA'],
    ['Tienda Altiplano (Convenio)', 'DNI', '40000008', '951000008', 'convenio@delyveloz.pe', 'CONVENIO', 'NO_APLICA', 0, 'JULIACA', 'JULIACA'],
    ['Distribuidora Sur (Corporativo)', 'DNI', '40000009', '951000009', 'corporativo@delyveloz.pe', 'CORPORATIVO', 'NO_APLICA', 0, 'JULIACA', 'JULIACA'],
    ['Ana Flores (Cliente Persona)', 'DNI', '40000010', '951000010', 'persona@delyveloz.pe', 'PERSONA', 'NO_APLICA', 0, 'JULIACA', 'JULIACA'],
    ['BFE Express (Convenio Aliado)', 'DNI', '40000011', '951000011', 'bfe@delyveloz.pe', 'CONVENIO', 'NO_APLICA', 0, 'JULIACA', 'JULIACA'],
  ];

  const userIds = {};
  for (const u of usuariosSeed) {
    const [ex] = await pool.query('SELECT id_usuario FROM usuarios WHERE email = ? OR numero_documento = ? LIMIT 1', [u[4], u[2]]);
    let idUsuario;
    if (ex.length === 0) {
      const [ins] = await pool.query(
        `INSERT INTO usuarios (nombre_completo, tipo_documento, numero_documento, telefono, email, password_hash, rol, modalidad_flota, sueldo_base, sede_asignada, sedes_autorizadas, activo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [u[0], u[1], u[2], u[3], u[4], passPruebaHash, u[5], u[6], u[7], u[8], u[9]]
      );
      idUsuario = ins.insertId;
    } else {
      idUsuario = ex[0].id_usuario;
    }
    userIds[u[4]] = idUsuario;

    if (['CENTRAL', 'ALMACEN', 'CAJA'].includes(u[5])) {
      for (const [mod, v, c, e, d] of permisosPorRol(u[5])) {
        await pool.query(
          'INSERT IGNORE INTO permisos_usuario (id_usuario, modulo, puede_ver, puede_crear, puede_editar, puede_eliminar) VALUES (?, ?, ?, ?, ?, ?)',
          [idUsuario, mod, v, c, e, d]
        );
      }
    }
  }

  // 2. Convenios
  const conveniosSeed = [
    { email: 'convenio@delyveloz.pe', ruc: '20601234561', razon: 'Tienda Altiplano E.I.R.L.', comercial: 'Tienda Altiplano', cat: 'B' },
    { email: 'corporativo@delyveloz.pe', ruc: '20609876541', razon: 'Distribuidora Sur S.A.C.', comercial: 'Distribuidora Sur', cat: 'A' },
    { email: 'bfe@delyveloz.pe', ruc: '20605327001', razon: '5327 BFE Corporation S.A.C.', comercial: 'BFE Express', cat: 'A' },
  ];

  let idConvenioBfe = null;
  for (const c of conveniosSeed) {
    const idUser = userIds[c.email];
    const [ex] = await pool.query('SELECT id_convenio FROM convenios WHERE id_usuario = ? LIMIT 1', [idUser]);
    let idConv;
    if (ex.length === 0) {
      const [ins] = await pool.query(
        'INSERT INTO convenios (id_usuario, ruc, razon_social, nombre_comercial, categoria_tarifa, maneja_stock_almacen, activo) VALUES (?, ?, ?, ?, ?, 1, 1)',
        [idUser, c.ruc, c.razon, c.comercial, c.cat]
      );
      idConv = ins.insertId;
    } else {
      idConv = ex[0].id_convenio;
    }
    if (c.email === 'bfe@delyveloz.pe') idConvenioBfe = idConv;
  }

  // 3. Tarifas base por si no existen
  const [[tarifaRow]] = await pool.query('SELECT id_tarifa FROM tarifas_sede LIMIT 1');
  let idTarifaDefault = tarifaRow?.id_tarifa;
  if (!idTarifaDefault) {
    const [insT] = await pool.query(
      `INSERT INTO tarifas_sede (sede_destino, sector_zona, categoria_cliente, precio_flete, puntos_entrega, activo)
       VALUES ('JULIACA', 'URBANO CENTRAL', 'B', 10.00, 10, 1)`
    );
    idTarifaDefault = insT.insertId;
  }

  const [[adminRow]] = await pool.query("SELECT id_usuario FROM usuarios WHERE rol = 'SUPERADMIN' LIMIT 1");
  const idAdmin = adminRow?.id_usuario || 1;

  // 4. Envíos con códigos WYB... y asignación a los 3 motorizados
  const enviosWyb = [
    {
      codigo_interno: 'DV-2026-859001',
      codigo_externo: 'WYB459001761',
      destinatario_nombre: 'Umbelina Reysi Huancapaza Quintana',
      destinatario_telefono: '951880101',
      sede_destino: 'JULIACA',
      sector_entrega: 'JULIACA - CERCADO / SAN MIGUEL (UBIGEO 211101)',
      direccion_entrega: 'Jr. Lambayeque 905',
      descripcion_contenido: 'Pants',
      monto_flete: 10.0,
      es_contraentrega: 0,
      monto_producto_cobrar: 0,
      estado_actual: 'ASIGNADO_RUTA',
      motoEmail: 'moto.fijo@delyveloz.pe',
      lat: -15.4925,
      lng: -70.1328,
    },
    {
      codigo_interno: 'DV-2026-847812',
      codigo_externo: 'WYB447812053',
      destinatario_nombre: 'Gianella Almanza Pilco',
      destinatario_telefono: '951880102',
      sede_destino: 'JULIACA',
      sector_entrega: 'JULIACA - SALIDA CUSCO / TAMBOPATA',
      direccion_entrega: 'Jr. Los Kollis 260',
      descripcion_contenido: 'Jacket, stickers, baby set, snow boots',
      monto_flete: 10.0,
      es_contraentrega: 1,
      monto_producto_cobrar: 65.0,
      estado_actual: 'EN_CAMINO',
      motoEmail: 'moto.fijo@delyveloz.pe',
      lat: -15.4861,
      lng: -70.1394,
    },
    {
      codigo_interno: 'DV-2026-855022',
      codigo_externo: 'WYB455022924',
      destinatario_nombre: 'Alexandra Gutierrez Ticona',
      destinatario_telefono: '951880103',
      sede_destino: 'JULIACA',
      sector_entrega: 'JULIACA - SALIDA PUNO / TAPARACHI',
      direccion_entrega: 'Jr. Los Angeles 535',
      descripcion_contenido: 'Paquete BFE Express 1 pieza',
      monto_flete: 10.0,
      es_contraentrega: 0,
      monto_producto_cobrar: 0,
      estado_actual: 'EN_ALMACEN_DESTINO',
      motoEmail: null,
    },
    {
      codigo_interno: 'DV-2026-861009',
      codigo_externo: 'WYB461009312',
      destinatario_nombre: 'Mateo Mamani Quispe',
      destinatario_telefono: '951880104',
      sede_destino: 'AZANGARO',
      sector_entrega: 'Casco urbano de Azángaro',
      direccion_entrega: 'Jr. Puno 412, Azángaro',
      descripcion_contenido: 'Calzado y prendas deportivas',
      monto_flete: 15.0,
      es_contraentrega: 1,
      monto_producto_cobrar: 120.0,
      estado_actual: 'ASIGNADO_RUTA',
      motoEmail: 'moto.comision@delyveloz.pe',
      lat: -14.9095,
      lng: -70.1958,
    },
    {
      codigo_interno: 'DV-2026-862004',
      codigo_externo: 'WYB462004518',
      destinatario_nombre: 'Valeria Condori Apaza',
      destinatario_telefono: '951880105',
      sede_destino: 'LAMPA',
      sector_entrega: 'Casco urbano de Lampa',
      direccion_entrega: 'Plaza de Armas 118, Lampa',
      descripcion_contenido: 'Accesorios y paquetería',
      monto_flete: 14.0,
      es_contraentrega: 0,
      monto_producto_cobrar: 0,
      estado_actual: 'ASIGNADO_RUTA',
      motoEmail: 'moto.lampa@delyveloz.pe',
      lat: -15.3632,
      lng: -70.3661,
    },
    {
      codigo_interno: 'DV-2026-863008',
      codigo_externo: 'WYB463008820',
      destinatario_nombre: 'Lucía Ticona Pari',
      destinatario_telefono: '951880106',
      sede_destino: 'JULIACA',
      sector_entrega: 'JULIACA - SALIDA AREQUIPA / CHILLA',
      direccion_entrega: 'Av. Circunvalación 780',
      descripcion_contenido: 'Ropa de temporada',
      monto_flete: 10.0,
      es_contraentrega: 0,
      monto_producto_cobrar: 0,
      estado_actual: 'EN_ALMACEN_ORIGEN',
      motoEmail: null,
    },
  ];

  for (const e of enviosWyb) {
    const [ex] = await pool.query(
      'SELECT id_encomienda FROM encomiendas WHERE codigo_interno = ? OR codigo_externo = ? LIMIT 1',
      [e.codigo_interno, e.codigo_externo]
    );
    let idEnc;
    if (ex.length === 0) {
      const [ins] = await pool.query(
        `INSERT INTO encomiendas
         (codigo_interno, codigo_externo, id_convenio, id_tarifa, remitente_nombre, remitente_telefono,
          destinatario_nombre, destinatario_telefono, sede_destino, sector_entrega, direccion_entrega,
          descripcion_contenido, es_contraentrega, monto_producto_cobrar, monto_flete, quien_paga_flete,
          estado_actual, intentos_visita, fecha_programada, origen_registro, confirmado_agencia)
         VALUES (?, ?, ?, ?, 'BFE Express', '951000011', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DESTINATARIO', ?, 0, CURDATE(), 'CONVENIO', 1)`,
        [
          e.codigo_interno,
          e.codigo_externo,
          idConvenioBfe,
          idTarifaDefault,
          e.destinatario_nombre,
          e.destinatario_telefono,
          e.sede_destino,
          e.sector_entrega,
          e.direccion_entrega,
          e.descripcion_contenido,
          e.es_contraentrega,
          e.monto_producto_cobrar,
          e.monto_flete,
          e.estado_actual,
        ]
      );
      idEnc = ins.insertId;
    } else {
      idEnc = ex[0].id_encomienda;
    }

    await pool.query(
      `INSERT IGNORE INTO trazabilidad_escaneos (id_encomienda, id_usuario, etapa, sede_operacion, observacion)
       VALUES (?, ?, 'ADMISION_ALMACEN', 'JULIACA', 'Ingreso de paquete BFE Express en almacén central')`,
      [idEnc, idAdmin]
    );

    if (e.motoEmail && userIds[e.motoEmail]) {
      const [rEx] = await pool.query(
        "SELECT id_ruta FROM rutas_motorizado WHERE id_encomienda = ? AND estado_asignacion = 'ACTIVA' LIMIT 1",
        [idEnc]
      );
      if (rEx.length === 0) {
        await pool.query(
          `INSERT INTO rutas_motorizado
           (id_encomienda, id_motorizado, fecha_asignacion, orden_reparto, ultima_latitud, ultima_longitud, estado_asignacion)
           VALUES (?, ?, CURDATE(), 1, ?, ?, 'ACTIVA')`,
          [idEnc, userIds[e.motoEmail], e.lat, e.lng]
        );
      }
    }
  }

  console.log('Seed de pruebas completado de forma idempotente.');
  process.exit(0);
}

runSeed().catch((err) => {
  console.error('Error en seedPruebas:', err);
  process.exit(1);
});
