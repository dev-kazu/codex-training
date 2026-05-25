export const fieldDefinitions = [
  {
    key: "date",
    header: "日付",
    label: "日付",
    type: "date",
    required: true
  },
  {
    key: "name",
    header: "氏名",
    label: "氏名",
    type: "text",
    required: true,
    placeholder: "山田 太郎"
  },
  {
    key: "category",
    header: "カテゴリ",
    label: "カテゴリ",
    type: "select",
    required: true,
    options: ["売上", "仕入", "経費", "その他"]
  },
  {
    key: "amount",
    header: "金額",
    label: "金額",
    type: "number",
    required: true,
    min: 0,
    placeholder: "10000"
  },
  {
    key: "memo",
    header: "メモ",
    label: "メモ",
    type: "textarea",
    required: false,
    placeholder: "任意のメモ"
  }
];

export const fieldHeaders = fieldDefinitions.map((field) => field.header);
