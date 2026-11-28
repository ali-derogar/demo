export const catalog = {
  sizes: [
    { id: 'small', label: 'کوچک', detail: '۲۴ سانتی‌متر', price: 289000 },
    { id: 'medium', label: 'متوسط', detail: '۳۰ سانتی‌متر', price: 359000 },
    { id: 'large', label: 'بزرگ', detail: '۳۶ سانتی‌متر', price: 429000 },
  ],
  doughs: [
    { id: 'classic', label: 'کلاسیک', detail: 'لبهٔ نرم و برشته', price: 0 },
    { id: 'thin', label: 'نازک', detail: 'باریک و ترد', price: 0 },
    { id: 'stuffed', label: 'پنیری', detail: 'لبهٔ پُر از پنیر', price: 35000 },
  ],
  sauces: [
    { id: 'tomato', label: 'گوجه', detail: 'ترشی و گرمای معمولی', price: 0 },
    { id: 'white', label: 'سس شیر', detail: 'نرم و خامه‌ای', price: 25000 },
    { id: 'pesto', label: 'پستو', detail: 'ریحان و مغزها', price: 45000 },
  ],
  cheeses: [
    { id: 'mozzarella', label: 'موتزارلا', detail: 'کششی و ملایم', price: 0 },
    { id: 'blend', label: 'موتزارلا و چدار', detail: 'کششی و غنی‌تر', price: 35000 },
    { id: 'none', label: 'بدون پنیر', detail: 'فقط سس و مواد انتخابی', price: 0 },
  ],
  toppings: [
    { id: 'pepperoni', label: 'پپرونی', price: 45000 },
    { id: 'mushroom', label: 'قارچ', price: 30000 },
    { id: 'pepper', label: 'فلفل دلمه‌ای', price: 25000 },
    { id: 'olive', label: 'زیتون', price: 25000 },
    { id: 'corn', label: 'ذرت', price: 20000 },
    { id: 'jalapeno', label: 'هالوپینو', price: 25000 },
  ],
};

export const money = (value) => new Intl.NumberFormat('fa-IR').format(value);

export function defaultSelection() {
  return {
    size: 'medium',
    dough: 'classic',
    sauce: 'tomato',
    cheese: 'mozzarella',
    toppings: ['pepperoni', 'mushroom'],
    quantity: 1,
  };
}

export function latinDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

export function cleanSelection(value) {
  const fallback = defaultSelection();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fallback;
  const option = (group, id, defaultId) => catalog[group].some((item) => item.id === id) ? id : defaultId;
  const quantity = Number(value.quantity);
  return {
    size: option('sizes', value.size, fallback.size),
    dough: option('doughs', value.dough, fallback.dough),
    sauce: option('sauces', value.sauce, fallback.sauce),
    cheese: option('cheeses', value.cheese, fallback.cheese),
    toppings: [...new Set((Array.isArray(value.toppings) ? value.toppings : []).filter((id) => catalog.toppings.some((item) => item.id === id)))],
    quantity: Number.isFinite(quantity) ? Math.min(6, Math.max(1, Math.trunc(quantity))) : 1,
  };
}

export function pricePizza(value) {
  const selection = cleanSelection(value);
  const size = catalog.sizes.find((item) => item.id === selection.size);
  const dough = catalog.doughs.find((item) => item.id === selection.dough);
  const sauce = catalog.sauces.find((item) => item.id === selection.sauce);
  const cheese = catalog.cheeses.find((item) => item.id === selection.cheese);
  const toppings = selection.toppings.map((id) => catalog.toppings.find((item) => item.id === id));
  const unit = size.price + dough.price + sauce.price + cheese.price + toppings.reduce((sum, item) => sum + item.price, 0);
  return {
    unit,
    total: unit * selection.quantity,
    lines: [
      { id: 'size', label: `پایهٔ پیتزای ${size.label}`, amount: size.price },
      { id: 'dough', label: `خمیر ${dough.label}`, amount: dough.price },
      { id: 'sauce', label: `سس ${sauce.label}`, amount: sauce.price },
      { id: 'cheese', label: cheese.id === 'none' ? 'بدون پنیر' : `پنیر ${cheese.label}`, amount: cheese.price },
      ...toppings.map((item) => ({ id: `topping-${item.id}`, label: item.label, amount: item.price })),
    ],
  };
}

export function normalizePhone(value) {
  let phone = latinDigits(value).replace(/[\s()\-]/g, '');
  if (phone.startsWith('+98')) phone = `0${phone.slice(3)}`;
  else if (phone.startsWith('98') && phone.length === 12) phone = `0${phone.slice(2)}`;
  return phone;
}

export function orderErrors(data = {}) {
  const name = String(data?.name ?? '').trim().replace(/\s+/g, ' ');
  const errors = {};
  if (name.length < 3) errors.name = 'نام نمایشی را با حداقل ۳ نویسه بنویس.';
  if (!/^09\d{9}$/.test(normalizePhone(data?.phone))) errors.phone = 'شمارهٔ همراه ۱۱ رقمی را با ۰۹ وارد کن.';
  return errors;
}
