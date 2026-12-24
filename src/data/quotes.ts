import type { Source } from "./sources";
import type { L3 } from "./types";

/** Verse of the day, as [surah, verse]. */
export const VERSES_OF_DAY: [number, number][] = [
  [94, 6], [13, 28], [2, 286], [39, 53], [65, 3], [2, 152], [3, 139], [29, 69], [14, 7], [2, 186], [49, 13], [16, 97], [40, 60], [20, 46],
  [57, 4], [93, 5], [25, 63], [55, 60], [2, 153], [64, 11], [33, 41], [17, 9], [41, 34], [59, 18], [10, 62], [31, 18], [3, 200], [73, 8],
];

export interface Quote { id: string; text: L3; source: Source }
const q = (source: Source, ...text: L3): Quote => ({ id: source.join("-"), text, source });

export const QUOTES: Quote[] = [
  q(["bukhari", 1], "إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ", "Actions are judged by intentions.", "Les actes ne valent que par les intentions."),
  q(["quran", "94:6"], "إِنَّ مَعَ الْعُسْرِ يُسْرًا", "Surely with hardship comes ease.", "Avec la difficulté vient certes la facilité."),
  q(["bukhari", 13], "لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ", "None of you truly believes until he loves for his brother what he loves for himself.", "Aucun de vous ne croit vraiment tant qu'il n'aime pas pour son frère ce qu'il aime pour lui-même."),
  q(["quran", "13:28"], "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", "Surely in the remembrance of Allah do hearts find rest.", "C'est par l'évocation d'Allah que les cœurs se tranquillisent."),
  q(["bukhari", 5027], "خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ", "The best of you are those who learn the Quran and teach it.", "Les meilleurs d'entre vous sont ceux qui apprennent le Coran et l'enseignent."),
  q(["quran", "65:3"], "وَمَنْ يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ", "Whoever relies upon Allah, He is enough for him.", "Quiconque place sa confiance en Allah, Il lui suffit."),
  q(["bukhari", 6464], "أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ", "The deeds most loved by Allah are the most constant, even if few.", "Les œuvres les plus aimées d'Allah sont les plus régulières, même modestes."),
  q(["muslim", 2699], "مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ", "Whoever takes a path in search of knowledge, Allah makes easy for him a path to Paradise.", "Quiconque emprunte un chemin à la recherche du savoir, Allah lui facilite un chemin vers le Paradis."),
  q(["quran", "2:152"], "فَاذْكُرُونِي أَذْكُرْكُمْ", "Remember Me and I will remember you.", "Évoquez-Moi, Je vous évoquerai."),
  q(["tirmidhi", 1987], "اتَّقِ اللَّهَ حَيْثُمَا كُنْتَ، وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا، وَخَالِقِ النَّاسَ بِخُلُقٍ حَسَنٍ", "Be mindful of Allah wherever you are, follow a bad deed with a good one to erase it, and treat people with good character.", "Crains Allah où que tu sois, fais suivre la mauvaise action d'une bonne qui l'effacera, et comporte-toi bien avec les gens."),
  q(["bukhari", 6018], "مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الْآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ", "Whoever believes in Allah and the Last Day should speak good or stay silent.", "Que celui qui croit en Allah et au Jour dernier dise du bien ou se taise."),
  q(["quran", "55:60"], "هَلْ جَزَاءُ الْإِحْسَانِ إِلَّا الْإِحْسَانُ", "Is the reward for good anything but good?", "La récompense du bien est-elle autre que le bien ?"),
];
