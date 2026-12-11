import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { labelOf, labelsOf } from '../catalog/catalog.js';
import { DuplicatesService } from './duplicates.service.js';
import { TZ, type Filters } from './filters.js';
import { RecordsService, repeatsOf } from './records.service.js';

const fmt = new Intl.DateTimeFormat('es-EC', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
});
const CLASIF_LABEL: Record<string, string> = {
  damnificado: 'Damnificado',
  afectado: 'Afectado',
  sin_afectacion: 'Sin afectación',
};
const when = (d: Date | null | undefined) => (d ? fmt.format(d) : '');
const siNo = (v: boolean | null | undefined) => (v == null ? '' : v ? 'Sí' : 'No');

@Injectable()
export class ExportService {
  constructor(
    private readonly records: RecordsService,
    private readonly duplicates: DuplicatesService,
  ) {}

  async build(f: Filters): Promise<Buffer> {
    const { records, persons, counts } = await this.records.exportRows(f);
    const dups = await this.duplicates.all(f);
    const heads = new Map(persons.filter((p) => p.position === 0).map((p) => [p.recordId, p]));

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Registro de ayudas';
    wb.created = new Date();

    const ws = sheet(wb, 'Registros', [
      ['Fecha', 18], ['Registrador', 20], ['Dispositivo', 38], ['Evento', 18], ['Lugar de registro', 24], ['Sitio', 22],
      ['Cantón', 16], ['Parroquia', 20], ['Comunidad', 22], ['Código hogar', 14], ['Jefe/a de hogar', 28],
      ['Documento', 14], ['N.º documento', 14], ['Veces registrado/a (jefe/a)', 12], ['Ayudas recibidas (jefe/a)', 12],
      ['Personas', 9], ['Clasificación', 16],
      ['Vivienda', 26], ['Tenencia', 14], ['Duerme en', 22], ['Bienes perdidos', 30], ['Medio de vida', 24],
      ['Afectación', 12], ['Pérdidas productivas', 28], ['Necesidades', 40], ['Recibió ayuda', 10], ['Organización', 26],
      ['Ayuda entregada', 36], ['Detalle de la ayuda', 30], ['Latitud', 12], ['Longitud', 12], ['Precisión GPS (m)', 12],
      ['Ubicación ajustada a mano', 12], ['GPS original: latitud', 12], ['GPS original: longitud', 12],
      ['Entrega en el mismo lugar', 12], ['Entrega: latitud', 12], ['Entrega: longitud', 12], ['Entrega: referencia', 30],
      ['ID registro', 38],
    ]);
    for (const r of records) {
      const h = heads.get(r.id);
      const rep = repeatsOf(counts, h?.docNum, r.recibioAyuda);
      ws.addRow([
        when(r.createdAt), r.registrador ?? '', r.deviceId, labelOf('evento', r.evento), labelOf('punto', r.punto), r.sitio ?? '',
        labelOf('canton', r.canton), labelOf('parroquia', r.parroquia), r.comunidad, r.idHogar, h?.nombres ?? '',
        labelOf('doc', h?.docTipo), h?.docNum ?? '', rep.vecesRegistrado, rep.ayudasRecibidas, r.nPersonas,
        CLASIF_LABEL[r.clasif] ?? r.clasif,
        labelOf('dano_viv', r.danoViv), labelOf('tenencia', r.tenencia), labelOf('ubic', r.ubic), labelsOf('bienes', r.bienes),
        labelOf('medio', r.medio), labelOf('af_mv', r.afMv), labelsOf('perd', r.perd), labelsOf('nec', r.nec),
        siNo(r.recibioAyuda), r.organizacion ?? '', labelsOf('ayuda', r.ayudaTipos), r.ayudaDetalle ?? '',
        r.lat, r.lng, r.gpsAccuracy ?? '',
        siNo(r.ubicacionAjustada), r.gpsLatOriginal ?? '', r.gpsLngOriginal ?? '',
        siNo(r.entregaMisma), r.entregaLat ?? '', r.entregaLng ?? '', r.entregaReferencia ?? '', r.id,
      ]);
    }

    const byId = new Map(records.map((r) => [r.id, r]));
    const wp = sheet(wb, 'Personas', [
      ['Código hogar', 14], ['Rol', 12], ['Nombres y apellidos', 30], ['Documento', 14], ['N.º documento', 14],
      ['Cédula válida', 12], ['Edad', 7], ['Grupo de edad', 12], ['Sexo', 9], ['Condiciones', 36], ['Situación', 14],
      ['Celular', 13], ['Veces registrado/a', 12], ['Ayudas recibidas', 12], ['Cantón', 16], ['Recibió ayuda', 10],
      ['Organización', 26], ['Fecha', 18], ['ID registro', 38],
    ]);
    for (const p of persons) {
      const r = byId.get(p.recordId);
      if (!r) continue;
      const rep = repeatsOf(counts, p.docNum, r.recibioAyuda);
      wp.addRow([
        r.idHogar, p.position === 0 ? 'Jefe/a' : 'Miembro', p.nombres, labelOf('doc', p.docTipo), p.docNum,
        p.cedOk === null ? '' : p.cedOk ? 'Sí' : 'No', p.edad, p.grupoEdad, labelOf('sexo', p.sexo), labelsOf('cond', p.cond),
        labelOf('estado', p.estado), p.celular ?? '', rep.vecesRegistrado, rep.ayudasRecibidas,
        labelOf('canton', r.canton), siNo(r.recibioAyuda), r.organizacion ?? '', when(r.createdAt), r.id,
      ]);
    }

    const wd = sheet(wb, 'Registros repetidos', [
      ['Documento', 14], ['N.º documento', 14], ['Nombres', 30], ['Veces registrado/a', 12], ['Ayudas recibidas', 12],
      ['¿Ayuda repetida?', 12], ['Organizaciones', 44], ['Cantones', 30], ['Primer registro', 18], ['Último registro', 18],
    ]);
    for (const d of dups) {
      wd.addRow([
        labelOf('doc', d.docTipo), d.docNum, d.nombres, d.registros, d.ayudas, d.ayudas > 1 ? 'Sí' : 'No',
        d.organizaciones.join(', '),
        d.cantones.map((c) => labelOf('canton', c)).join(', '), when(new Date(d.primera)), when(new Date(d.ultima)),
      ]);
    }

    return Buffer.from(await wb.xlsx.writeBuffer());
  }
}

function sheet(wb: ExcelJS.Workbook, name: string, cols: [string, number][]): ExcelJS.Worksheet {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = cols.map(([header, width]) => ({ header, width }));
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F4C5C' } };
  head.alignment = { vertical: 'middle', wrapText: true };
  head.height = 30;
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  return ws;
}
