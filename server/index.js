import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import multer from "multer";
import {
  appendRecordToWorkbook,
  buildDownloadName,
  isXlsxFileName,
  XLSX_MIME_TYPE
} from "./workbook.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const port = Number(process.env.PORT ?? 3000);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024
  },
  fileFilter: (req, file, callback) => {
    if (!isXlsxFileName(file.originalname)) {
      callback(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "file"));
      return;
    }

    callback(null, true);
  }
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/workbooks/append", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      const error = new Error("Excelファイルを選択してください。");
      error.statusCode = 400;
      throw error;
    }

    let record;
    try {
      record = JSON.parse(req.body.record ?? "{}");
    } catch {
      const error = new Error("入力内容を確認してください。");
      error.statusCode = 400;
      error.details = [{ field: "record", message: "入力データが不正です。" }];
      throw error;
    }

    const updatedWorkbook = await appendRecordToWorkbook(req.file.buffer, record);
    const downloadName = buildDownloadName(req.file.originalname);

    res.setHeader("Content-Type", XLSX_MIME_TYPE);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`
    );
    res.send(Buffer.from(updatedWorkbook));
  } catch (error) {
    next(error);
  }
});

app.use("/api", (req, res) => {
  res.status(404).json({ error: "APIエンドポイントが見つかりません。" });
});

const clientDistPath = path.resolve(__dirname, "../dist");
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(clientDistPath, "index.html"));
  });
}

app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Excelファイルは10MB以下にしてください。"
        : "xlsxファイルを選択してください。";
    res.status(400).json({ error: message });
    return;
  }

  res.status(error.statusCode ?? 500).json({
    error: error.message || "処理中にエラーが発生しました。",
    details: error.details ?? []
  });
});

app.listen(port, () => {
  console.log(`API server listening on http://localhost:${port}`);
});
