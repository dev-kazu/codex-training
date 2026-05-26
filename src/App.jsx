import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Send, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { fieldDefinitions } from "../shared/fields.mjs";

const initialRecord = Object.fromEntries(
  fieldDefinitions.map((field) => [
    field.key,
    field.type === "date" ? new Date().toISOString().slice(0, 10) : ""
  ])
);

const appendEndpoint = "/api/workbooks/append";

function getResponseFileName(response, fallbackName) {
  const disposition = response.headers.get("content-disposition") ?? "";
  const encodedMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (encodedMatch) {
    return decodeURIComponent(encodedMatch[1]);
  }

  return fallbackName.replace(/\.xlsx$/i, "_updated.xlsx");
}

function getConnectionErrorMessage() {
  if (window.location.protocol === "file:") {
    return "HTMLファイルを直接開いているため、APIに接続できません。npm run dev を起動して http://localhost:5173/ から開いてください。";
  }

  if (window.location.port === "5173") {
    return "APIサーバーに接続できません。npm run dev を起動し直し、api 側のエラーが出ていないか確認してください。";
  }

  return "APIサーバーに接続できません。npm run build の後は npm start で起動したURLから開いてください。";
}

async function getErrorMessage(response) {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const payload = await response.json().catch(() => null);
    return payload?.error ?? "Excelファイルを更新できませんでした。";
  }

  if ([500, 502, 503, 504].includes(response.status)) {
    return "APIサーバーが応答しません。npm run dev を起動し直し、api 側のエラーを確認してください。";
  }

  if (response.status === 404) {
    return "APIエンドポイントが見つかりません。フロントだけを起動していないか確認してください。";
  }

  return "Excelファイルを更新できませんでした。";
}

function App() {
  const [file, setFile] = useState(null);
  const [record, setRecord] = useState(initialRecord);
  const [status, setStatus] = useState({ type: "idle", message: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedFileLabel = useMemo(() => {
    if (!file) {
      return "未選択";
    }

    return `${file.name} (${Math.ceil(file.size / 1024).toLocaleString()} KB)`;
  }, [file]);

  function updateRecord(key, value) {
    setRecord((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!file) {
      setStatus({ type: "error", message: "xlsxファイルを選択してください。" });
      return;
    }

    setIsSubmitting(true);
    setStatus({ type: "idle", message: "" });

    const formData = new FormData();
    formData.append("file", file);
    formData.append("record", JSON.stringify(record));

    try {
      const response = await fetch(appendEndpoint, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const blob = await response.blob();
      const downloadName = getResponseFileName(response, file.name);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setStatus({ type: "success", message: `${downloadName} を作成しました。` });
    } catch (error) {
      const isNetworkError =
        error instanceof TypeError && /fetch|network|load/i.test(error.message);

      setStatus({
        type: "error",
        message: isNetworkError
          ? getConnectionErrorMessage()
          : error.message || "処理中にエラーが発生しました。"
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            <FileSpreadsheet size={24} />
          </span>
          <div>
            <h1>Excel追記フォーム</h1>
            <p>固定フォームから先頭シートへ1行追加</p>
          </div>
        </div>
      </header>

      <form className="workspace" onSubmit={handleSubmit}>
        <section className="panel upload-panel" aria-labelledby="upload-title">
          <div className="panel-heading">
            <h2 id="upload-title">Excelファイル</h2>
            <span className="badge">.xlsx</span>
          </div>

          <label className="file-drop">
            <input
              type="file"
              accept=".xlsx"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setStatus({ type: "idle", message: "" });
              }}
            />
            <Upload size={30} />
            <span>{selectedFileLabel}</span>
          </label>
        </section>

        <section className="panel form-panel" aria-labelledby="form-title">
          <div className="panel-heading">
            <h2 id="form-title">入力内容</h2>
            <span className="required-note">* 必須</span>
          </div>

          <div className="field-grid">
            {fieldDefinitions.map((field) => (
              <label
                className={`field field-${field.type}`}
                key={field.key}
                htmlFor={field.key}
              >
                <span>
                  {field.label}
                  {field.required ? <b aria-hidden="true">*</b> : null}
                </span>
                {field.type === "select" ? (
                  <select
                    id={field.key}
                    required={field.required}
                    value={record[field.key]}
                    onChange={(event) => updateRecord(field.key, event.target.value)}
                  >
                    <option value="">選択</option>
                    {field.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : field.type === "textarea" ? (
                  <textarea
                    id={field.key}
                    placeholder={field.placeholder}
                    value={record[field.key]}
                    onChange={(event) => updateRecord(field.key, event.target.value)}
                  />
                ) : (
                  <input
                    id={field.key}
                    type={field.type}
                    min={field.min}
                    required={field.required}
                    placeholder={field.placeholder}
                    value={record[field.key]}
                    onChange={(event) => updateRecord(field.key, event.target.value)}
                  />
                )}
              </label>
            ))}
          </div>

          <div className="actions">
            <button className="primary-button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Download size={18} /> : <Send size={18} />}
              <span>{isSubmitting ? "作成中" : "追記してダウンロード"}</span>
            </button>
          </div>

          {status.message ? (
            <div className={`status status-${status.type}`} role="status">
              {status.type === "success" ? (
                <CheckCircle2 size={18} />
              ) : (
                <AlertCircle size={18} />
              )}
              <span>{status.message}</span>
            </div>
          ) : null}
        </section>
      </form>
    </main>
  );
}

export default App;
