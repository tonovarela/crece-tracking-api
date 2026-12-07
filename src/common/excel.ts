import ExcelJS from 'exceljs';

export interface HojaExcel {
  nombre: string;
  /** Líneas de título antes de la tabla (en negritas). */
  titulos: string[];
  columnas: string[];
  filas: Array<Array<string | number | null | undefined>>;
}

/** Genera un .xlsx con una hoja: títulos, encabezado en negritas y filtros. */
export async function generarExcel(hoja: HojaExcel): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'crece-tracking-api';
  const ws = libro.addWorksheet(hoja.nombre.slice(0, 31));

  for (const titulo of hoja.titulos) {
    ws.addRow([titulo]).font = { bold: true, size: 12 };
  }
  const filaEncabezado = ws.addRow(hoja.columnas);
  filaEncabezado.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  filaEncabezado.eachCell((celda) => {
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF121D86' } };
  });
  for (const fila of hoja.filas) {
    ws.addRow(fila.map((v) => (v == null ? '' : v)));
  }

  ws.autoFilter = {
    from: { row: filaEncabezado.number, column: 1 },
    to: { row: filaEncabezado.number, column: hoja.columnas.length },
  };
  ws.columns.forEach((columna, i) => {
    const largo = Math.max(
      hoja.columnas[i]?.length ?? 0,
      ...hoja.filas.map((f) => String(f[i] ?? '').length),
    );
    columna.width = Math.min(Math.max(largo + 2, 10), 60);
  });

  return Buffer.from(await libro.xlsx.writeBuffer());
}
