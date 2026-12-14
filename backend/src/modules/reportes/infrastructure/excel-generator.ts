import ExcelJS from "exceljs";
import type { GeneradorExcel, HojaExcel } from "../application/ports";

export async function generarExcel(hojas: HojaExcel[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  for (const hoja of hojas) {
    const ws = wb.addWorksheet(hoja.nombre.slice(0, 31));
    const headerRow = ws.addRow(hoja.headers);
    headerRow.font = { bold: true };
    for (const fila of hoja.filas) ws.addRow(fila);
    ws.columns.forEach((col) => {
      col.width = 24;
    });
  }
  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer as ArrayBuffer);
}

export const generadorExcel: GeneradorExcel = { libro: generarExcel };
