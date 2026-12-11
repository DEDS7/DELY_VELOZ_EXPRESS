import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';

function generarBarcodeDataUrl(codigo) {
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, String(codigo || 'DV-000000'), {
    format: 'CODE128',
    width: 2,
    height: 48,
    displayValue: false,
    margin: 0,
  });
  return canvas.toDataURL('image/png');
}

async function generarQrDataUrl(texto) {
  return QRCode.toDataURL(String(texto || ''), {
    width: 140,
    margin: 1,
    color: { dark: '#111827', light: '#FFFFFF' },
  });
}

function dibujarLogoDely(doc, x, y, size = 16) {
  doc.setFillColor(250, 204, 21);
  doc.roundedRect(x, y, size, size, 2, 2, 'F');
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(size * 0.75);
  doc.text('DV', x + size / 2, y + size * 0.68, { align: 'center' });
  doc.setFillColor(220, 38, 38);
  doc.circle(x + size, y + size, size * 0.14, 'F');
}

function dibujarLogoConvenio(doc, nombre, xRight, y, size = 16) {
  const iniciales = String(nombre || 'CV').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9 ]/g, '').trim().slice(0, 2).toUpperCase() || 'CV';
  const x = xRight - size;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, size, size, 2, 2, 'F');
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(size * 0.7);
  doc.text(iniciales, x + size / 2, y + size * 0.67, { align: 'center' });
}
async function imageUrlToBase64(url) {
  try {
    const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/api$/, '');
    const fullUrl = url.startsWith('http') ? url : `${apiBase}${url}`;
    const res = await fetch(fullUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function descargarEtiqueta10x10Pdf(pedido) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [100, 100] });

  // Encabezado negro carbón con acento amarillo
  doc.setFillColor(17, 24, 39);
  doc.rect(3, 3, 94, 13, 'F');
  doc.setFillColor(250, 204, 21);
  doc.rect(3, 3, 4, 13, 'F');

  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DELY VELOZ EXPRESS', 9, 9.5);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(6.5);
  doc.text('JULIACA • AZÁNGARO • LAMPA', 9, 13.5);

  // Badge sede destino
  doc.setFillColor(220, 38, 38);
  doc.roundedRect(68, 5.5, 26, 8, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text(String(pedido.sede_destino || 'JULIACA'), 81, 10.8, { align: 'center' });

  // Código de barras + QR
  const barcodeUrl = generarBarcodeDataUrl(pedido.codigo_interno);
  const qrUrl = await generarQrDataUrl(
    `${window.location.origin}/?codigo=${encodeURIComponent(pedido.codigo_interno)}`
  );

  doc.addImage(barcodeUrl, 'PNG', 5, 18, 63, 14);
  doc.addImage(qrUrl, 'PNG', 72, 17, 23, 23);

  doc.setTextColor(17, 24, 39);
  doc.setFont('courier', 'bold');
  doc.setFontSize(10.5);
  doc.text(String(pedido.codigo_interno || ''), 36.5, 36.5, { align: 'center' });

  if (pedido.codigo_externo) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.text(`EXT: ${pedido.codigo_externo}`, 5, 40.5);
  }

  doc.setDrawColor(200, 200, 200);
  doc.line(3, 42.5, 97, 42.5);

  // Datos Destinatario
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('DESTINATARIO:', 5, 47);

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(9.5);
  doc.text(String(pedido.destinatario_nombre || '').slice(0, 34), 5, 51.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`TEL: ${pedido.destinatario_telefono || '-'}   |   SECTOR: ${pedido.sector_entrega || '-'}`, 5, 56);

  const dirLines = doc.splitTextToSize(`DIR: ${pedido.direccion_entrega || '-'}`, 90);
  doc.text(dirLines.slice(0, 2), 5, 60.5);

  const refText = `CONTENIDO: ${String(pedido.descripcion_contenido || 'Paquete').slice(0, 42)}`;
  doc.text(refText, 5, 70);

  if (pedido.convenio_nombre || pedido.remitente_nombre) {
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(`REMITE: ${String(pedido.convenio_nombre || pedido.remitente_nombre).slice(0, 40)}`, 5, 75);
  }

  // Caja inferior de cobro / flete
  doc.setDrawColor(17, 24, 39);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(4, 79, 92, 16, 1.5, 1.5, 'FD');

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(`FLETE: S/ ${Number(pedido.monto_flete || 0).toFixed(2)} (${pedido.quien_paga_flete || 'DESTINATARIO'})`, 7, 84.5);

  if (Number(pedido.es_contraentrega) === 1) {
    doc.setTextColor(220, 38, 38);
    doc.setFontSize(10);
    doc.text(`CONTRAENTREGA: S/ ${Number(pedido.monto_producto_cobrar || 0).toFixed(2)}`, 7, 91.5);
  } else {
    doc.setTextColor(16, 185, 129);
    doc.setFontSize(8.5);
    doc.text('SIN COBRO DE PRODUCTO (PAGADO)', 7, 91.5);
  }

  doc.save(`Etiqueta_10x10_${pedido.codigo_interno}.pdf`);
}

export function generarPdfEstandarConvenio({ convenio, pedidos = [], fechaDesde, fechaHasta }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Encabezado dual: Dely Veloz Express (izq) y Convenio (der)
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setFillColor(250, 204, 21);
  doc.rect(0, 26, 210, 2.5, 'F');

  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  dibujarLogoDely(doc, 10, 5, 16);
  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('DELY VELOZ EXPRESS', 30, 12);

  doc.setTextColor(229, 231, 235);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Distribuidora & Servicios Delivery Dely Veloz S.A.C. • RUC 20606383291', 30, 17.5);
  doc.text('Pj. Militar 720, San Miguel, Juliaca • Cobertura: Juliaca, Azángaro y Lampa', 30, 22);

  const nombreConv = convenio?.nombre_comercial || convenio?.razon_social || 'CONVENIO CORPORATIVO';
  dibujarLogoConvenio(doc, nombreConv, 198, 6, 16);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(nombreConv.slice(0, 32), 176, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (convenio?.ruc) doc.text(`RUC: ${convenio.ruc}`, 176, 17.5, { align: 'right' });
  doc.text(`Reporte Estándar • ${new Date().toLocaleDateString('es-PE')}`, 176, 22, { align: 'right' });

  // Resumen ejecutivo
  const totalPedidos = pedidos.length;
  const entregados = pedidos.filter((p) => p.estado_actual === 'ENTREGADO').length;
  const incidencias = pedidos.filter((p) => ['INCIDENCIA_REPROGRAMADO', 'DEVUELTO_ORIGEN'].includes(p.estado_actual)).length;
  const totalFletes = pedidos.reduce((acc, p) => acc + Number(p.monto_flete || 0), 0);
  const totalCod = pedidos.reduce((acc, p) => acc + (Number(p.es_contraentrega) === 1 ? Number(p.monto_producto_cobrar || 0) : 0), 0);

  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Resumen Operativo y Liquidación de Envíos', 14, 37);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  const rango = fechaDesde || fechaHasta ? `Periodo: ${fechaDesde || '...'} al ${fechaHasta || 'Hoy'}` : 'Periodo: Todos los registros recientes';
  doc.text(`${rango}   |   Total Pedidos: ${totalPedidos}   |   Entregados: ${entregados}   |   Incidencias/Dev.: ${incidencias}`, 14, 43);
  doc.text(`Total Fletes: S/ ${totalFletes.toFixed(2)}   |   Total Contraentrega (COD): S/ ${totalCod.toFixed(2)}`, 14, 48.5);

  autoTable(doc, {
    startY: 54,
    head: [['Código', 'Ext.', 'Destinatario', 'Sede', 'Flete (S/)', 'COD (S/)', 'Estado Final']],
    body: pedidos.map((p) => [
      p.codigo_interno,
      p.codigo_externo || '-',
      String(p.destinatario_nombre || '').slice(0, 26),
      p.sede_destino,
      `S/ ${Number(p.monto_flete || 0).toFixed(2)}`,
      Number(p.es_contraentrega) === 1 ? `S/ ${Number(p.monto_producto_cobrar || 0).toFixed(2)}` : '-',
      String(p.estado_actual || '').replaceAll('_', ' '),
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [17, 24, 39], textColor: [250, 204, 21], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(`Reporte_Estandar_${nombreConv.replace(/\s+/g, '_')}.pdf`);
}

export async function generarPdfSuperDetalladoConvenio({ convenio, pedidos = [], fechaDesde, fechaHasta }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Encabezado
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setFillColor(220, 38, 38);
  doc.rect(0, 26, 210, 2.5, 'F');

  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  dibujarLogoDely(doc, 10, 5, 16);
  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('DELY VELOZ EXPRESS', 30, 12);

  doc.setTextColor(229, 231, 235);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Auditoría Logística Súper Detallada (Escaneos, Llamadas, Incidencias y Fotos GPS)', 30, 17.5);
  doc.text('Juliaca / San Miguel • Azángaro • Lampa', 30, 22);

  const nombreConv = convenio?.nombre_comercial || convenio?.razon_social || 'CONVENIO CORPORATIVO';
  dibujarLogoConvenio(doc, nombreConv, 198, 6, 16);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(nombreConv.slice(0, 32), 176, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (convenio?.ruc) doc.text(`RUC: ${convenio.ruc}`, 176, 17.5, { align: 'right' });
  doc.text(`Generado: ${new Date().toLocaleString('es-PE')}`, 176, 22, { align: 'right' });

  let y = 36;
  const rango = fechaDesde || fechaHasta ? `${fechaDesde || '...'} al ${fechaHasta || 'Hoy'}` : 'Histórico reciente';
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total de envíos auditados: ${pedidos.length}   |   Periodo: ${rango}`, 14, y);
  y += 8;

  for (const p of pedidos) {
    if (y > 245) {
      doc.addPage();
      y = 18;
    }

    // Cabecera de pedido
    doc.setFillColor(243, 244, 246);
    doc.rect(14, y, 182, 14, 'F');
    doc.setDrawColor(209, 213, 219);
    doc.rect(14, y, 182, 14, 'S');

    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`${p.codigo_interno}${p.codigo_externo ? ` (${p.codigo_externo})` : ''}`, 17, y + 5.5);

    doc.setTextColor(220, 38, 38);
    doc.text(String(p.estado_actual || '').replaceAll('_', ' '), 193, y + 5.5, { align: 'right' });

    doc.setTextColor(55, 65, 81);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `Dest: ${p.destinatario_nombre} (${p.destinatario_telefono}) | Sede: ${p.sede_destino} - ${p.sector_entrega} | Flete: S/ ${Number(p.monto_flete || 0).toFixed(2)}`,
      17,
      y + 11
    );
    y += 17;

    // Escaneos
    if (p.escaneos && p.escaneos.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(17, 24, 39);
      doc.text('Historial de Escaneos:', 16, y);
      y += 4;
      doc.setFont('helvetica', 'normal');
      for (const s of p.escaneos) {
        if (y > 275) {
          doc.addPage();
          y = 18;
        }
        doc.text(
          `• ${new Date(s.fecha_hora).toLocaleString('es-PE')} — ${s.etapa} (${s.sede_operacion})${s.observacion ? `: ${s.observacion}` : ''}`,
          19,
          y
        );
        y += 4;
      }
    }

    // Llamadas registradas
    if (p.rutas && p.rutas.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Gestión de Ruta y Llamadas:', 16, y);
      y += 4;
      doc.setFont('helvetica', 'normal');
      for (const r of p.rutas) {
        if (y > 275) {
          doc.addPage();
          y = 18;
        }
        const horaLlamada = r.hora_llamada_previa
          ? new Date(r.hora_llamada_previa).toLocaleString('es-PE')
          : 'No registrada';
        doc.text(
          `• Motorizado: ${r.motorizado_nombre || '-'} | Llamada previa: ${r.llamada_previa_realizada ? 'SÍ' : 'NO'} (${horaLlamada}) | Estado ruta: ${r.estado_asignacion}`,
          19,
          y
        );
        y += 4;
      }
    }

    // Evidencias e Incidencias + Fotos geolocalizadas
    if (p.evidencias && p.evidencias.length > 0) {
      for (const ev of p.evidencias) {
        if (y > 240) {
          doc.addPage();
          y = 18;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(ev.tipo_cierre === 'VISITA_FALLIDA' ? 220 : 21, ev.tipo_cierre === 'VISITA_FALLIDA' ? 38 : 128, ev.tipo_cierre === 'VISITA_FALLIDA' ? 38 : 61);
        doc.text(
          `Cierre: ${ev.tipo_cierre} (${new Date(ev.fecha_hora).toLocaleString('es-PE')}) — GPS: ${ev.latitud_captura}, ${ev.longitud_captura}`,
          16,
          y
        );
        y += 4;
        doc.setTextColor(55, 65, 81);
        doc.setFont('helvetica', 'normal');
        if (ev.motivo_incidencia) {
          doc.text(`Motivo incidencia: ${ev.motivo_incidencia}`, 19, y);
          y += 4;
        }

        const [img1, img2] = await Promise.all([
          ev.foto_1_url ? imageUrlToBase64(ev.foto_1_url) : null,
          ev.foto_2_url ? imageUrlToBase64(ev.foto_2_url) : null,
        ]);

        if (img1 || img2) {
          if (y > 248) {
            doc.addPage();
            y = 18;
          }
          if (img1) doc.addImage(img1, 'JPEG', 19, y, 36, 26);
          if (img2) doc.addImage(img2, 'JPEG', 59, y, 36, 26);
          y += 29;
        }
      }
    }

    y += 4;
  }

  doc.save(`Reporte_SuperDetallado_${nombreConv.replace(/\s+/g, '_')}.pdf`);
}

