import type { L3 } from "./types";

export interface Place { id: string; name: L3; lat: number; lng: number; tz: string; method?: number }

const DZ = "Africa/Algiers";
/** Aladhan method 19: Algerian Ministry of Religious Affairs (Fajr 18°, Isha 17°). */
export const ALGERIA_METHOD = 19;

const W: [code: number, ar: string, latin: string, lat: number, lng: number][] = [
  [1, "أدرار", "Adrar", 27.874, -0.294], [2, "الشلف", "Chlef", 36.165, 1.335], [3, "الأغواط", "Laghouat", 33.8, 2.865],
  [4, "أم البواقي", "Oum El Bouaghi", 35.875, 7.114], [5, "باتنة", "Batna", 35.556, 6.174], [6, "بجاية", "Béjaïa", 36.753, 5.067],
  [7, "بسكرة", "Biskra", 34.85, 5.728], [8, "بشار", "Béchar", 31.617, -2.216], [9, "البليدة", "Blida", 36.47, 2.828],
  [10, "البويرة", "Bouira", 36.374, 3.902], [11, "تمنراست", "Tamanrasset", 22.785, 5.523], [12, "تبسة", "Tébessa", 35.404, 8.124],
  [13, "تلمسان", "Tlemcen", 34.878, -1.315], [14, "تيارت", "Tiaret", 35.371, 1.317], [15, "تيزي وزو", "Tizi Ouzou", 36.712, 4.046],
  [16, "الجزائر", "Alger", 36.754, 3.059], [17, "الجلفة", "Djelfa", 34.673, 3.263], [18, "جيجل", "Jijel", 36.82, 5.766],
  [19, "سطيف", "Sétif", 36.19, 5.409], [20, "سعيدة", "Saïda", 34.83, 0.151], [21, "سكيكدة", "Skikda", 36.876, 6.909],
  [22, "سيدي بلعباس", "Sidi Bel Abbès", 35.19, -0.631], [23, "عنابة", "Annaba", 36.9, 7.767], [24, "قالمة", "Guelma", 36.462, 7.426],
  [25, "قسنطينة", "Constantine", 36.365, 6.615], [26, "المدية", "Médéa", 36.264, 2.754], [27, "مستغانم", "Mostaganem", 35.931, 0.089],
  [28, "المسيلة", "M'Sila", 35.706, 4.542], [29, "معسكر", "Mascara", 35.397, 0.14], [30, "ورقلة", "Ouargla", 31.949, 5.325],
  [31, "وهران", "Oran", 35.697, -0.633], [32, "البيض", "El Bayadh", 33.68, 1.02], [33, "إليزي", "Illizi", 26.483, 8.467],
  [34, "برج بوعريريج", "Bordj Bou Arréridj", 36.073, 4.761], [35, "بومرداس", "Boumerdès", 36.766, 3.477], [36, "الطارف", "El Tarf", 36.767, 8.314],
  [37, "تندوف", "Tindouf", 27.671, -8.148], [38, "تيسمسيلت", "Tissemsilt", 35.607, 1.811], [39, "الوادي", "El Oued", 33.368, 6.867],
  [40, "خنشلة", "Khenchela", 35.436, 7.143], [41, "سوق أهراس", "Souk Ahras", 36.286, 7.951], [42, "تيبازة", "Tipaza", 36.59, 2.448],
  [43, "ميلة", "Mila", 36.45, 6.264], [44, "عين الدفلى", "Aïn Defla", 36.264, 1.968], [45, "النعامة", "Naâma", 33.267, -0.317],
  [46, "عين تموشنت", "Aïn Témouchent", 35.297, -1.14], [47, "غرداية", "Ghardaïa", 32.49, 3.673], [48, "غليزان", "Relizane", 35.737, 0.556],
  [49, "تيميمون", "Timimoun", 29.263, 0.231], [50, "برج باجي مختار", "Bordj Badji Mokhtar", 21.328, 0.954], [51, "أولاد جلال", "Ouled Djellal", 34.417, 5.067],
  [52, "بني عباس", "Béni Abbès", 30.13, -2.167], [53, "عين صالح", "In Salah", 27.197, 2.483], [54, "عين قزام", "In Guezzam", 19.572, 5.769],
  [55, "تقرت", "Touggourt", 33.105, 6.058], [56, "جانت", "Djanet", 24.555, 9.485], [57, "المغير", "El M'Ghair", 33.951, 5.924],
  [58, "المنيعة", "El Meniaa", 30.579, 2.879],
];

export interface Wilaya extends Place { code: number }
export const WILAYAS: Wilaya[] = W.map(([code, ar, latin, lat, lng]) => ({
  id: `w${code}`, code, name: [ar, latin, latin], lat, lng, tz: DZ, method: ALGERIA_METHOD,
}));

/** Algerian towns offered next to the wilayas. */
export const TOWNS: Place[] = [
  { id: "bir-el-djir", name: ["بئر الجير (وهران)", "Bir El Djir (Oran)", "Bir El Djir (Oran)"], lat: 35.72, lng: -0.545, tz: DZ, method: ALGERIA_METHOD },
  { id: "kolea", name: ["القليعة (تيبازة)", "Koléa (Tipaza)", "Koléa (Tipaza)"], lat: 36.639, lng: 2.768, tz: DZ, method: ALGERIA_METHOD },
];

/** Method 21: Moroccan Ministry of Habous (Fajr 19°, Isha 17°). */
const MA = { tz: "Africa/Casablanca", method: 21 };
export const MOROCCO: Place[] = [
  { id: "casablanca", name: ["الدار البيضاء", "Casablanca", "Casablanca"], lat: 33.573, lng: -7.59, ...MA },
  { id: "rabat", name: ["الرباط", "Rabat", "Rabat"], lat: 34.021, lng: -6.841, ...MA },
  { id: "fes", name: ["فاس", "Fes", "Fès"], lat: 34.033, lng: -5.0, ...MA },
  { id: "marrakesh", name: ["مراكش", "Marrakesh", "Marrakech"], lat: 31.63, lng: -7.989, ...MA },
  { id: "tangier", name: ["طنجة", "Tangier", "Tanger"], lat: 35.76, lng: -5.834, ...MA },
  { id: "agadir", name: ["أكادير", "Agadir", "Agadir"], lat: 30.428, lng: -9.598, ...MA },
  { id: "meknes", name: ["مكناس", "Meknes", "Meknès"], lat: 33.894, lng: -5.547, ...MA },
  { id: "oujda", name: ["وجدة", "Oujda", "Oujda"], lat: 34.681, lng: -1.908, ...MA },
  { id: "tetouan", name: ["تطوان", "Tetouan", "Tétouan"], lat: 35.578, lng: -5.368, ...MA },
  { id: "laayoune", name: ["العيون", "Laayoune", "Laâyoune"], lat: 27.154, lng: -13.203, ...MA },
];

export const CITIES: Place[] = [
  { id: "makkah", name: ["مكة المكرمة", "Makkah", "La Mecque"], lat: 21.4225, lng: 39.8262, tz: "Asia/Riyadh", method: 4 },
  { id: "madinah", name: ["المدينة المنورة", "Madinah", "Médine"], lat: 24.4672, lng: 39.6112, tz: "Asia/Riyadh", method: 4 },
  { id: "jerusalem", name: ["القدس", "Jerusalem", "Jérusalem"], lat: 31.778, lng: 35.235, tz: "Asia/Jerusalem", method: 3 },
  { id: "tunis", name: ["تونس", "Tunis", "Tunis"], lat: 36.806, lng: 10.181, tz: "Africa/Tunis", method: 18 },
  { id: "tripoli", name: ["طرابلس", "Tripoli", "Tripoli"], lat: 32.887, lng: 13.191, tz: "Africa/Tripoli", method: 3 },
  { id: "cairo", name: ["القاهرة", "Cairo", "Le Caire"], lat: 30.044, lng: 31.236, tz: "Africa/Cairo", method: 5 },
  { id: "istanbul", name: ["إسطنبول", "Istanbul", "Istanbul"], lat: 41.008, lng: 28.978, tz: "Europe/Istanbul", method: 13 },
  { id: "dubai", name: ["دبي", "Dubai", "Dubaï"], lat: 25.205, lng: 55.271, tz: "Asia/Dubai", method: 16 },
  { id: "doha", name: ["الدوحة", "Doha", "Doha"], lat: 25.285, lng: 51.531, tz: "Asia/Qatar", method: 10 },
  { id: "paris", name: ["باريس", "Paris", "Paris"], lat: 48.857, lng: 2.352, tz: "Europe/Paris", method: 12 },
  { id: "marseille", name: ["مرسيليا", "Marseille", "Marseille"], lat: 43.296, lng: 5.37, tz: "Europe/Paris", method: 12 },
  { id: "lyon", name: ["ليون", "Lyon", "Lyon"], lat: 45.764, lng: 4.836, tz: "Europe/Paris", method: 12 },
  { id: "brussels", name: ["بروكسل", "Brussels", "Bruxelles"], lat: 50.85, lng: 4.352, tz: "Europe/Brussels", method: 3 },
  { id: "london", name: ["لندن", "London", "Londres"], lat: 51.507, lng: -0.128, tz: "Europe/London", method: 3 },
  { id: "madrid", name: ["مدريد", "Madrid", "Madrid"], lat: 40.417, lng: -3.704, tz: "Europe/Madrid", method: 3 },
  { id: "berlin", name: ["برلين", "Berlin", "Berlin"], lat: 52.52, lng: 13.405, tz: "Europe/Berlin", method: 3 },
  { id: "montreal", name: ["مونتريال", "Montreal", "Montréal"], lat: 45.502, lng: -73.567, tz: "America/Toronto", method: 2 },
  { id: "new-york", name: ["نيويورك", "New York", "New York"], lat: 40.713, lng: -74.006, tz: "America/New_York", method: 2 },
  { id: "kuala-lumpur", name: ["كوالالمبور", "Kuala Lumpur", "Kuala Lumpur"], lat: 3.139, lng: 101.687, tz: "Asia/Kuala_Lumpur", method: 17 },
  { id: "jakarta", name: ["جاكرتا", "Jakarta", "Jakarta"], lat: -6.208, lng: 106.846, tz: "Asia/Jakarta", method: 20 },
];
