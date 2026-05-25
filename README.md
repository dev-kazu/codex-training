# Excel追記フォーム

固定フォームの入力内容を、アップロードした `.xlsx` の先頭シート末尾へ1行追記するWebアプリです。

## 使い方

```bash
npm install
npm run dev
```

ブラウザで http://localhost:5173/ を開きます。

## フォーム項目

初期項目は `日付`、`氏名`、`カテゴリ`、`金額`、`メモ` です。項目名や選択肢を変える場合は `shared/fields.mjs` を編集します。

## 確認コマンド

```bash
npm test
npm run build
npm audit --audit-level=moderate
```
