// Shared Excel & CSV formatting helpers for CareFlow HIS + MedLedger (askmesolutions.com)
import * as XLSX from 'xlsx';

/**
 * Computes comfortable column widths from header names and cell content
 * so exported Excel files never show truncated text or "###".
 */
export function autoFitColumns(ws, rows, minWidth = 10, maxWidth = 42) {
  if (!ws || !Array.isArray(rows) || rows.length === 0) return ws;
  const headers = Object.keys(rows[0] || {});
  ws['!cols'] = headers.map((key) => {
    let maxLen = String(key).length;
    const sample = rows.slice(0, 200);
    for (const row of sample) {
      const val = row?.[key];
      const len = val == null ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(maxWidth, Math.max(minWidth, maxLen + 3)) };
  });
  return ws;
}

/**
 * Exports one or more sheets to a clean, auto-fitted .xlsx workbook.
 * @param {Array<{ name: string, rows: Array<object> }>} sheets
 * @param {string} filename
 */
export function exportStyledExcel(sheets, filename) {
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ name, rows }) => {
    const safeName = String(name || 'Sheet1').slice(0, 31);
    const data = rows && rows.length ? rows : [{ Info: 'No records available' }];
    const ws = XLSX.utils.json_to_sheet(data);
    autoFitColumns(ws, data);
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  });
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

/**
 * Exports rows to UTF-8 CSV (with BOM so Microsoft Excel preserves symbols & Unicode).
 */
export function exportCleanCsv(rows, filename) {
  if (!rows || !rows.length) return;
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
