import path from "node:path";
import ExcelJS from "exceljs";
import { fieldDefinitions } from "../shared/fields.mjs";

export const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function isXlsxFileName(fileName = "") {
  return path.extname(fileName).toLowerCase() === ".xlsx";
}

export function validateRecord(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    const error = new Error("入力内容を確認してください。");
    error.statusCode = 400;
    error.details = [{ field: "record", message: "入力データが不正です。" }];
    throw error;
  }

  const values = {};
  const details = [];

  for (const field of fieldDefinitions) {
    const rawValue = record[field.key];
    const stringValue =
      rawValue === null || rawValue === undefined ? "" : String(rawValue).trim();

    if (field.required && stringValue === "") {
      details.push({
        field: field.key,
        message: `${field.label}は必須です。`
      });
      continue;
    }

    if (field.type === "number") {
      if (stringValue === "") {
        values[field.key] = "";
        continue;
      }

      const numericValue = Number(stringValue);
      if (!Number.isFinite(numericValue)) {
        details.push({
          field: field.key,
          message: `${field.label}は数値で入力してください。`
        });
        continue;
      }

      if (field.min !== undefined && numericValue < field.min) {
        details.push({
          field: field.key,
          message: `${field.label}は${field.min}以上で入力してください。`
        });
        continue;
      }

      values[field.key] = numericValue;
      continue;
    }

    if (field.type === "select" && stringValue !== "") {
      if (!field.options.includes(stringValue)) {
        details.push({
          field: field.key,
          message: `${field.label}の値が不正です。`
        });
        continue;
      }
    }

    values[field.key] = stringValue;
  }

  if (details.length > 0) {
    const error = new Error("入力内容を確認してください。");
    error.statusCode = 400;
    error.details = details;
    throw error;
  }

  return values;
}

export function ensureHeaders(worksheet) {
  const headerRow = worksheet.getRow(1);
  const headerMap = new Map();

  headerRow.eachCell({ includeEmpty: false }, (cell, columnNumber) => {
    const header = String(cell.value ?? "").trim();
    if (header) {
      headerMap.set(header, columnNumber);
    }
  });

  let lastColumn = Math.max(headerRow.cellCount, worksheet.actualColumnCount, 0);

  for (const field of fieldDefinitions) {
    if (!headerMap.has(field.header)) {
      lastColumn += 1;
      headerRow.getCell(lastColumn).value = field.header;
      headerMap.set(field.header, lastColumn);
    }
  }

  headerRow.commit();
  return headerMap;
}

export async function appendRecordToWorkbook(fileBuffer, record) {
  const values = validateRecord(record);
  const workbook = new ExcelJS.Workbook();

  try {
    await workbook.xlsx.load(fileBuffer);
  } catch {
    const error = new Error("Excelファイルを読み込めませんでした。");
    error.statusCode = 400;
    throw error;
  }

  const worksheet = workbook.worksheets[0] ?? workbook.addWorksheet("Sheet1");
  const headerMap = ensureHeaders(worksheet);
  const nextRowNumber = Math.max(worksheet.actualRowCount + 1, 2);
  const nextRow = worksheet.getRow(nextRowNumber);

  for (const field of fieldDefinitions) {
    nextRow.getCell(headerMap.get(field.header)).value = values[field.key];
  }

  nextRow.commit();
  return workbook.xlsx.writeBuffer();
}

export function buildDownloadName(originalName = "workbook.xlsx") {
  const safeBaseName = path.basename(originalName).replace(/\.xlsx$/i, "");
  return `${safeBaseName || "workbook"}_updated.xlsx`;
}
