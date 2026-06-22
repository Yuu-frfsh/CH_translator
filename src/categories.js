// Display metadata for categories. Keys must match the .tsv filenames in
// data/source/ (lower-case, no extension). Any category present in the data
// but missing here falls back to its raw key with a default icon.
//
// "imported" is the bucket for phrases added inside the app (by any user).

export const CATEGORY_META = {
  imported: { ar: "إضافاتي", zh: "我的添加", icon: "📝", order: 0 },
  general: { ar: "عام", zh: "常用", icon: "💬", order: 1 },
  introductions: { ar: "تعريف بالنفس", zh: "自我介绍", icon: "🤝", order: 2 },
  factory: { ar: "المصنع", zh: "工厂", icon: "🏭", order: 3 },
  medical_devices: { ar: "أجهزة طبية", zh: "医疗器械", icon: "🩺", order: 4 },
  negotiation: { ar: "التفاوض", zh: "谈判", icon: "🤞", order: 5 },
  payments: { ar: "الدفع", zh: "付款", icon: "💰", order: 6 },
  restaurant: { ar: "المطعم", zh: "餐厅", icon: "🍜", order: 7 },
  // Extra keys from the brief — used automatically if you add these files:
  greetings: { ar: "تحيات", zh: "问候", icon: "👋", order: 8 },
  materials: { ar: "المواد والخامات", zh: "材料", icon: "🪵", order: 9 },
  shopping: { ar: "التسوق", zh: "购物", icon: "🛍️", order: 10 },
  hotel: { ar: "الفندق", zh: "酒店", icon: "🏨", order: 11 },
  taxi: { ar: "التاكسي", zh: "出租车", icon: "🚕", order: 12 },
  numbers: { ar: "الأرقام", zh: "数字", icon: "🔢", order: 13 },
  emergency: { ar: "الطوارئ", zh: "紧急", icon: "🚨", order: 14 },
};

export const TYPE_META = {
  word: { ar: "كلمة", zh: "单词" },
  phrase: { ar: "عبارة", zh: "短语" },
  question: { ar: "سؤال", zh: "问题" },
  answer: { ar: "إجابة", zh: "回答" },
};

export function categoryLabel(key, lang = "ar") {
  return CATEGORY_META[key]?.[lang] ?? key;
}
export function categoryIcon(key) {
  return CATEGORY_META[key]?.icon ?? "🏷️";
}
export function categoryOrder(key) {
  return CATEGORY_META[key]?.order ?? 999;
}
export function typeLabel(key, lang = "ar") {
  return TYPE_META[key]?.[lang] ?? key;
}
