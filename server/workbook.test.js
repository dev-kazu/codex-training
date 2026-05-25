import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import {
  appendRecordToWorkbook,
  buildDownloadName,
  validateRecord
} from "./workbook.js";

async function createWorkbookBuffer(headers, rows = []) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Data");
  sheet.addRow(headers);
  for (const row of rows) {
    sheet.addRow(row);
  }
  return workbook.xlsx.writeBuffer();
}

test("appendRecordToWorkbook appends values to matching columns", async () => {
  const input = await createWorkbookBuffer(
    ["氏名", "金額", "日付", "カテゴリ", "メモ"],
    [["既存 太郎", 5000, "2026-01-01", "売上", "既存"]]
  );

  const output = await appendRecordToWorkbook(input, {
    date: "2026-05-25",
    name: "山田 太郎",
    category: "経費",
    amount: "1200",
    memo: "交通費"
  });

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(output);
  const sheet = workbook.worksheets[0];
  const appendedRow = sheet.getRow(3);

  assert.equal(appendedRow.getCell(1).value, "山田 太郎");
  assert.equal(appendedRow.getCell(2).value, 1200);
  assert.equal(appendedRow.getCell(3).value, "2026-05-25");
  assert.equal(appendedRow.getCell(4).value, "経費");
  assert.equal(appendedRow.getCell(5).value, "交通費");
});

test("appendRecordToWorkbook creates missing headers before appending", async () => {
  const input = await createWorkbookBuffer(["氏名"]);

  const output = await appendRecordToWorkbook(input, {
    date: "2026-05-25",
    name: "佐藤 花子",
    category: "売上",
    amount: 30000,
    memo: ""
  });

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(output);
  const sheet = workbook.worksheets[0];
  const headers = sheet.getRow(1).values.slice(1);

  assert.deepEqual(headers, ["氏名", "日付", "カテゴリ", "金額", "メモ"]);
  assert.equal(sheet.getRow(2).getCell(1).value, "佐藤 花子");
  assert.equal(sheet.getRow(2).getCell(4).value, 30000);
});

test("validateRecord rejects missing required fields", () => {
  assert.throws(
    () => validateRecord({ date: "", name: "", category: "売上", amount: "" }),
    /入力内容を確認してください。/
  );
});

test("buildDownloadName appends updated suffix", () => {
  assert.equal(buildDownloadName("records.xlsx"), "records_updated.xlsx");
});
