import type { L3 } from "./types";

export type ReciterGroup = "algeria" | "warsh" | "calm" | "featured";
/**
 * Reciters shown first in the library. `source` is the reciter's number on mp3quran.net, where the recordings,
 * riwaya and surah list come from. Null means no trustworthy source has been found yet: the name is listed without
 * a play button until an admin adds one. `country` is left out where it is not certain.
 */
export interface FeaturedReciter { id: string; source: number | null; name: L3; group: ReciterGroup; country?: string }

const r = (id: string, source: number | null, group: ReciterGroup, country: string | undefined, ar: string, latin: string): FeaturedReciter =>
  ({ id, source, group, country, name: [ar, latin, latin] });

export const FEATURED: FeaturedReciter[] = [
  r("yassin", 14, "algeria", "DZ", "ياسين الجزائري", "Yassin Al-Jazairi"),
  r("belalia", 27, "algeria", "DZ", "رشيد بلعالية", "Rachid Belalia"),
  r("sheim", 307, "algeria", "DZ", "عبد العزيز سحيم", "Abdelaziz Sheim"),
  r("hamama", 28, "algeria", "DZ", "زكريا حمامة", "Zakaria Hamama"),
  r("debbah", null, "algeria", "DZ", "سعيد دباح", "Said Debbah"),
  r("mokatli", null, "algeria", "DZ", "محمد مقاتلي", "Mohamed Mokatli"),
  r("riad", null, "algeria", "DZ", "رياض الجزائري", "Riad Al-Jazairi"),
  r("benhassan", null, "algeria", undefined, "عبد الكريم بن حسان", "Abdelkrim Benhassan"),
  r("ainaoui", null, "warsh", undefined, "بلال العيناوي", "Bilal Al-Ainaoui"),
  r("kazabri", 80, "warsh", "MA", "عمر القزابري", "Omar Al-Kazabri"),
  r("kouchi", 16, "warsh", "MA", "العيون الكوشي", "Laayoun El Kouchi"),
  r("ikouchi", null, "warsh", undefined, "إبراهيم الكوشي", "Ibrahim El Kouchi"),
  r("sriri", null, "warsh", "MA", "مولود السريري", "Mouloud Sriri"),
  r("laaroussi", null, "warsh", undefined, "فؤاد العروسي", "Fouad Laaroussi"),
  r("daoudi", null, "warsh", undefined, "طارق الداودي", "Tarik Daoudi"),
  r("sobhi", 253, "featured", "EG", "إسلام صبحي", "Islam Sobhi"),
  r("majed", 236, "featured", undefined, "عبد الرحمن الماجد", "Abdulrahman Al-Majed"),
  r("sudais", 54, "featured", "SA", "عبد الرحمن السديس", "Abdurrahman As-Sudais"),
  r("sufi", 64, "featured", "SO", "عبد الرشيد صوفي", "Abdulrashid Sufi"),
  r("dosari", 92, "calm", "SA", "ياسر الدوسري", "Yasser Al-Dosari"),
  r("muaiqly", 102, "calm", "SA", "ماهر المعيقلي", "Maher Al-Muaiqly"),
  r("qatami", 86, "calm", "SA", "ناصر القطامي", "Nasser Al-Qatami"),
  r("yamani", 219, "calm", "YE", "وديع اليمني", "Wadee Al-Yamani"),
  r("kurdi", 221, "calm", "IQ", "رعد محمد الكردي", "Raad Al-Kurdi"),
  r("rifai", 89, "calm", "SA", "هاني الرفاعي", "Hani Ar-Rifai"),
  r("luhaidan", 107, "calm", "SA", "محمد اللحيدان", "Muhammad Al-Luhaidan"),
  r("abbad", 81, "calm", undefined, "فارس عباد", "Fares Abbad"),
  r("alafasy", 123, "calm", "KW", "مشاري العفاسي", "Mishary Alafasy"),
  r("salimi", 245, "calm", "SA", "منصور السالمي", "Mansour As-Salimi"),
  r("shatri", 4, "calm", "SA", "أبو بكر الشاطري", "Abu Bakr Ash-Shatri"),
];

/** Well-known differences between Warsh from Nafi' and Hafs from 'Asim. Both are transmitted recitations. */
export const WARSH_HAFS: { surah: number; ayah: number; hafs: string; warsh: string; note: L3 }[] = [
  { surah: 1, ayah: 4, hafs: "مَٰلِكِ يَوْمِ ٱلدِّينِ", warsh: "مَلِكِ يَوْمِ ٱلدِّينِ", note: ["حفص بالألف، وورش بغير ألف.", "Master in Hafs, King in Warsh.", "Maître chez Hafs, Roi chez Warsh."] },
  { surah: 2, ayah: 9, hafs: "وَمَا يَخْدَعُونَ", warsh: "وَمَا يُخَٰدِعُونَ", note: ["ورش بضم الياء وألف بعد الخاء.", "Warsh adds an alif after the kha.", "Warsh ajoute un alif après le kha."] },
  { surah: 2, ayah: 10, hafs: "يَكْذِبُونَ", warsh: "يُكَذِّبُونَ", note: ["حفص بالتخفيف من الكذب، وورش بالتشديد من التكذيب.", "They lied in Hafs, they denied in Warsh.", "Ils mentaient chez Hafs, ils démentaient chez Warsh."] },
  { surah: 2, ayah: 119, hafs: "وَلَا تُسْـَٔلُ", warsh: "وَلَا تَسْـَٔلْ", note: ["حفص على الخبر، وورش على النهي.", "You will not be asked in Hafs, do not ask in Warsh.", "Tu ne seras pas interrogé chez Hafs, ne demande pas chez Warsh."] },
  { surah: 2, ayah: 125, hafs: "وَٱتَّخِذُوا۟", warsh: "وَٱتَّخَذُوا۟", note: ["حفص بكسر الخاء أمرًا، وورش بفتحها خبرًا.", "Take (a command) in Hafs, they took in Warsh.", "Prenez (ordre) chez Hafs, ils ont pris chez Warsh."] },
  { surah: 2, ayah: 132, hafs: "وَوَصَّىٰ", warsh: "وَأَوْصَىٰ", note: ["المعنى واحد: الوصية.", "Same meaning: he enjoined.", "Même sens : il recommanda."] },
  { surah: 2, ayah: 184, hafs: "فِدْيَةٌ طَعَامُ مِسْكِينٍ", warsh: "فِدْيَةُ طَعَامِ مَسَٰكِينَ", note: ["حفص بالتنوين والإفراد، وورش بالإضافة والجمع.", "A poor person in Hafs, poor people in Warsh.", "Un pauvre chez Hafs, des pauvres chez Warsh."] },
  { surah: 2, ayah: 214, hafs: "حَتَّىٰ يَقُولَ ٱلرَّسُولُ", warsh: "حَتَّىٰ يَقُولُ ٱلرَّسُولُ", note: ["حفص بنصب الفعل، وورش برفعه.", "The verb ends in fatha in Hafs, damma in Warsh.", "Le verbe finit par fatha chez Hafs, damma chez Warsh."] },
  { surah: 3, ayah: 133, hafs: "وَسَارِعُوٓا۟", warsh: "سَارِعُوٓا۟", note: ["ورش بغير واو في أوله.", "Warsh has no opening waw.", "Warsh n'a pas le waw initial."] },
  { surah: 3, ayah: 146, hafs: "قَٰتَلَ مَعَهُۥ", warsh: "قُتِلَ مَعَهُۥ", note: ["حفص من القتال، وورش من القتل.", "Fought in Hafs, was killed in Warsh.", "Combattit chez Hafs, fut tué chez Warsh."] },
  { surah: 57, ayah: 24, hafs: "فَإِنَّ ٱللَّهَ هُوَ ٱلْغَنِىُّ ٱلْحَمِيدُ", warsh: "فَإِنَّ ٱللَّهَ ٱلْغَنِىُّ ٱلْحَمِيدُ", note: ["ورش بغير «هو».", "Warsh is without the pronoun huwa.", "Warsh est sans le pronom huwa."] },
  { surah: 91, ayah: 15, hafs: "وَلَا يَخَافُ", warsh: "فَلَا يَخَافُ", note: ["حفص بالواو، وورش بالفاء.", "Hafs has waw, Warsh has fa.", "Hafs a waw, Warsh a fa."] },
];
