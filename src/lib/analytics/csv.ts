/**
 * CSV for spreadsheets (Excel, Google Sheets, LibreOffice).
 * - Cells that start with = + - @ (or tab / carriage return) are prefixed with ' so a
 *   spreadsheet never runs them as formulas (CSV injection).
 * - Starts with a UTF-8 BOM so Excel shows Tamil text correctly.
 */
export type CsvCell = string | number | boolean | null | undefined;

export function csvCell(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  let s = typeof value === "string" ? value : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(","));
  return `﻿${lines.join("\r\n")}\r\n`;
}
