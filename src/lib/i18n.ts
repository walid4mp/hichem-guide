import { type L3, type Lang, LANG_INDEX } from "@/data/types";
import { useSettings } from "@/store/settings";

const dict = {
  appName: ["هشام دليلك إلى الجنة", "Hichem Guide You to Paradise", "Hichem Guide You to Paradise"],
  home: ["الرئيسية", "Home", "Accueil"],
  quran: ["القرآن", "Quran", "Coran"],
  tafsir: ["التفسير", "Tafsir", "Tafsir"],
  tafsirAsbab: ["التفسير وأسباب النزول", "Tafsir and revelation", "Tafsir et révélation"],
  asbab: ["أسباب النزول", "Causes of revelation", "Causes de révélation"],
  stories: ["القصص", "Stories", "Récits"],
  adhkar: ["الأذكار", "Adhkar", "Adhkar"],
  hadith: ["الحديث", "Hadith", "Hadith"],
  hadithFiqh: ["الحديث والفقه والعقيدة", "Hadith, fiqh and creed", "Hadith, fiqh et croyance"],
  fiqh: ["الفقه", "Fiqh", "Fiqh"],
  aqeedah: ["العقيدة", "Creed", "Croyance"],
  prayer: ["الصلاة", "Prayer", "Prière"],
  prayerQibla: ["مواقيت الصلاة والقبلة", "Prayer times and qibla", "Horaires de prière et qibla"],
  worship: ["ركن العبادة", "Worship hub", "Espace d'adoration"],
  profile: ["حسابي", "Profile", "Profil"],
  admin: ["لوحة الإدارة", "Admin dashboard", "Administration"],
  more: ["المزيد", "More", "Plus"],
  about: ["عن التطبيق", "About", "À propos"],
  search: ["ابحث", "Search", "Rechercher"],
  play: ["تشغيل", "Play", "Lire"],
  pause: ["إيقاف مؤقت", "Pause", "Pause"],
  stop: ["إيقاف", "Stop", "Arrêter"],
  next: ["التالي", "Next", "Suivant"],
  previous: ["السابق", "Previous", "Précédent"],
  listen: ["استمع", "Listen", "Écouter"],
  copy: ["نسخ", "Copy", "Copier"],
  copied: ["تم النسخ", "Copied", "Copié"],
  share: ["مشاركة", "Share", "Partager"],
  favorite: ["إضافة إلى المفضلة", "Add to favorites", "Ajouter aux favoris"],
  unfavorite: ["إزالة من المفضلة", "Remove from favorites", "Retirer des favoris"],
  bookmark: ["حفظ الموضع", "Save my place", "Marquer ma place"],
  bookmarked: ["تم حفظ الموضع", "Place saved", "Place enregistrée"],
  retry: ["إعادة المحاولة", "Try again", "Réessayer"],
  loadFailed: ["تعذّر التحميل. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.", "This didn't load. Check your connection, then try again.", "Le chargement a échoué. Vérifiez votre connexion, puis réessayez."],
  loading: ["جارٍ التحميل", "Loading", "Chargement"],
  noResults: ["لا نتائج. جرّب كلمة أخرى.", "No results. Try another word.", "Aucun résultat. Essayez un autre mot."],
  close: ["إغلاق", "Close", "Fermer"],
  back: ["رجوع", "Back", "Retour"],
  speed: ["السرعة", "Speed", "Vitesse"],
  voice: ["الصوت", "Voice", "Voix"],
  autoVoice: ["تلقائي", "Automatic", "Automatique"],
  settings: ["الإعدادات", "Settings", "Réglages"],
  language: ["اللغة", "Language", "Langue"],
  darkMode: ["الوضع الداكن", "Dark mode", "Mode sombre"],
  toggleTheme: ["تبديل المظهر", "Switch theme", "Changer de thème"],
  audioFailed: ["تعذّر تشغيل الصوت. تحقق من اتصالك أو اختر قارئًا آخر.", "The audio didn't play. Check your connection or pick another reciter.", "L'audio n'a pas pu être lu. Vérifiez votre connexion ou choisissez un autre récitateur."],
  noVoice: ["لا يوجد صوت لهذه اللغة على جهازك. أضفه من إعدادات تحويل النص إلى كلام.", "Your device has no voice for this language. Add one in its text-to-speech settings.", "Votre appareil n'a pas de voix pour cette langue. Ajoutez-en une dans les réglages de synthèse vocale."],
  noSpeech: ["متصفحك لا يدعم القراءة الصوتية.", "This browser can't read text aloud.", "Ce navigateur ne peut pas lire le texte à voix haute."],
  speechFailed: ["توقفت القراءة الصوتية. أعد المحاولة.", "Reading aloud stopped. Try again.", "La lecture vocale s'est arrêtée. Réessayez."],
  source: ["المصدر", "Source", "Source"],
  // home
  nextPrayer: ["الصلاة القادمة", "Next prayer", "Prochaine prière"],
  in: ["بعد", "in", "dans"],
  continueReading: ["تابع القراءة", "Continue reading", "Reprendre la lecture"],
  startReading: ["ابدأ بقراءة سورة الفاتحة", "Start with Al-Fatihah", "Commencer par Al-Fatiha"],
  verseOfDay: ["آية اليوم", "Verse of the day", "Verset du jour"],
  todaysAdhkar: ["أذكار هذا الوقت", "Adhkar for now", "Adhkar du moment"],
  explore: ["استكشف", "Explore", "Explorer"],
  // quran
  surahs: ["السور", "Surahs", "Sourates"],
  juz: ["الجزء", "Juz", "Juz"],
  hizb: ["الحزب", "Hizb", "Hizb"],
  surah: ["سورة", "Surah", "Sourate"],
  ayah: ["آية", "Verse", "Verset"],
  meccan: ["مكية", "Meccan", "Mecquoise"],
  medinan: ["مدنية", "Medinan", "Médinoise"],
  searchSurah: ["ابحث عن سورة بالاسم أو الرقم", "Find a surah by name or number", "Trouver une sourate par nom ou numéro"],
  reciter: ["القارئ", "Reciter", "Récitateur"],
  playAll: ["استمع من البداية", "Play from the start", "Lire depuis le début"],
  translation: ["الترجمة", "Translation", "Traduction"],
  noTranslation: ["بدون ترجمة", "No translation", "Sans traduction"],
  openTafsir: ["تفسير الآية", "Verse tafsir", "Tafsir du verset"],
  fontSize: ["حجم الخط", "Text size", "Taille du texte"],
  verseSync: ["قراءة متزامنة مع الآيات", "Verse by verse", "Verset par verset"],
  fullSurah: ["مكتبة القرّاء (سور كاملة)", "Reciter library (full surahs)", "Bibliothèque (sourates complètes)"],
  fullSurahHint: ["تلاوات كاملة من mp3quran.net، دون تمييز الآيات.", "Full recitations from mp3quran.net, without verse highlighting.", "Récitations complètes de mp3quran.net, sans suivi des versets."],
  // tafsir
  chooseVerse: ["اختر السورة والآية", "Choose a surah and verse", "Choisir une sourate et un verset"],
  tafsirArabicOnly: ["هذا التفسير متاح بالعربية.", "This tafsir is available in Arabic.", "Ce tafsir est disponible en arabe."],
  searchAsbab: ["ابحث في أسباب النزول", "Search causes of revelation", "Rechercher une cause de révélation"],
  wahidi: ["أسباب النزول للواحدي (بالإنجليزية)", "Al-Wahidi, Asbab al-Nuzul (English)", "Al-Wahidi, Asbab al-Nuzul (en anglais)"],
  noWahidi: ["لم يذكر الواحدي سببًا لهذه الآية.", "Al-Wahidi records no cause for this verse.", "Al-Wahidi ne mentionne pas de cause pour ce verset."],
  // stories
  prophets: ["الأنبياء", "Prophets", "Prophètes"],
  sahaba: ["الصحابة", "Companions", "Compagnons"],
  saved: ["المحفوظات", "Saved", "Enregistrés"],
  chapter: ["الفصل", "Chapter", "Chapitre"],
  chapters: ["فصول", "chapters", "chapitres"],
  markRead: ["أتممت القراءة", "Mark as read", "Marquer comme lu"],
  read: ["مقروء", "Read", "Lu"],
  fromQuran: ["من القرآن", "From the Quran", "Dans le Coran"],
  emptySaved: ["لا شيء محفوظ بعد. افتح قصة واضغط على علامة الحفظ.", "Nothing saved yet. Open a story and tap the bookmark.", "Rien d'enregistré. Ouvrez un récit et touchez le marque-page."],
  // adhkar
  categories: ["التصنيفات", "Categories", "Catégories"],
  favorites: ["المفضلة", "Favorites", "Favoris"],
  statistics: ["الإحصائيات", "Statistics", "Statistiques"],
  searchAdhkar: ["ابحث في الأذكار والأدعية", "Search adhkar and duas", "Rechercher adhkar et invocations"],
  tapToCount: ["اضغط للعدّ", "Tap to count", "Touchez pour compter"],
  done: ["تم", "Done", "Terminé"],
  reset: ["إعادة العدّ", "Reset count", "Remettre à zéro"],
  noFavorites: ["لا أذكار مفضلة بعد. اضغط على القلب بجانب أي ذكر.", "No favorites yet. Tap the heart on any dhikr.", "Aucun favori. Touchez le cœur d'un dhikr."],
  countToday: ["تكرارات اليوم", "Counted today", "Comptés aujourd'hui"],
  countTotal: ["المجموع", "All time", "Total"],
  completedToday: ["أذكار مكتملة اليوم", "Adhkar finished today", "Adhkar terminés aujourd'hui"],
  dayStreak: ["أيام متتالية", "Day streak", "Jours d'affilée"],
  last7: ["آخر 7 أيام", "Last 7 days", "7 derniers jours"],
  // hadith
  bukhari: ["صحيح البخاري", "Sahih al-Bukhari", "Sahih al-Boukhari"],
  muslim: ["صحيح مسلم", "Sahih Muslim", "Sahih Mouslim"],
  nawawi: ["الأربعون النووية", "40 Hadith an-Nawawi", "Les 40 hadiths de Nawawi"],
  book: ["الكتاب", "Book", "Livre"],
  searchHadith: ["ابحث في هذا الكتاب", "Search this book", "Rechercher dans ce livre"],
  searchWhole: ["ابحث في المجموعة كاملة", "Search the whole collection", "Chercher dans tout le recueil"],
  searchWholeHint: ["ينزّل المجموعة مرة واحدة (بضعة ميغابايت).", "Downloads the collection once (a few megabytes).", "Télécharge le recueil une seule fois (quelques Mo)."],
  showMore: ["عرض المزيد", "Show more", "Afficher plus"],
  evidence: ["الدليل", "Evidence", "Preuve"],
  fiqhNote: ["هذه خلاصة ميسّرة لما اشتهر، وقد تختلف التفاصيل بين المذاهب. اسأل إمام مسجدك فيما يخص حالتك.", "This is a simplified summary. Details differ between schools of law, so ask your local imam about your own case.", "Ceci est un résumé simplifié. Les détails varient selon les écoles ; consultez votre imam pour votre cas."],
  // prayer
  fajr: ["الفجر", "Fajr", "Fajr"],
  sunrise: ["الشروق", "Sunrise", "Lever du soleil"],
  dhuhr: ["الظهر", "Dhuhr", "Dhohr"],
  asr: ["العصر", "Asr", "Asr"],
  maghrib: ["المغرب", "Maghrib", "Maghreb"],
  isha: ["العشاء", "Isha", "Icha"],
  imsak: ["الإمساك", "Imsak", "Imsak"],
  midnight: ["منتصف الليل", "Midnight", "Minuit"],
  lastThird: ["الثلث الأخير", "Last third", "Dernier tiers"],
  location: ["الموقع", "Location", "Lieu"],
  useGps: ["استخدم موقعي", "Use my location", "Utiliser ma position"],
  locating: ["جارٍ تحديد الموقع", "Finding you", "Localisation"],
  gpsDenied: ["لم نتمكن من تحديد موقعك. اسمح بالوصول إلى الموقع أو اختر ولايتك.", "We couldn't find your location. Allow location access or choose your wilaya.", "Position introuvable. Autorisez la localisation ou choisissez votre wilaya."],
  myLocation: ["موقعي", "My location", "Ma position"],
  near: ["قرب", "Near", "Près de"],
  wilayas: ["ولايات الجزائر", "Algerian wilayas", "Wilayas d'Algérie"],
  worldCities: ["مدن العالم", "World cities", "Villes du monde"],
  week: ["هذا الأسبوع", "This week", "Cette semaine"],
  day: ["اليوم", "Day", "Jour"],
  today: ["اليوم", "Today", "Aujourd'hui"],
  qibla: ["القبلة", "Qibla", "Qibla"],
  qiblaBearing: ["{n}° من الشمال", "{n}° from north", "{n}° depuis le nord"],
  enableCompass: ["تفعيل البوصلة", "Turn on compass", "Activer la boussole"],
  compassOn: ["أدر هاتفك حتى يشير السهم الذهبي إلى الأعلى.", "Turn your phone until the gold arrow points up.", "Tournez le téléphone jusqu'à ce que la flèche dorée pointe vers le haut."],
  facingQibla: ["أنت باتجاه القبلة", "You are facing the qibla", "Vous êtes face à la qibla"],
  noCompass: ["لا توجد بوصلة في هذا الجهاز. استخدم الزاوية المكتوبة مع بوصلة أخرى.", "This device has no compass. Use the angle above with another compass.", "Cet appareil n'a pas de boussole. Utilisez l'angle ci-dessus avec une autre boussole."],
  adhanAlert: ["تنبيه الأذان", "Adhan alert", "Alerte adhan"],
  adhanHint: ["يعمل ما دام التطبيق مفتوحًا.", "Works while the app is open.", "Fonctionne tant que l'application est ouverte."],
  adhanNow: ["حان الآن وقت صلاة {p}", "It's time for {p}", "C'est l'heure de {p}"],
  offlineTimes: ["حُسبت المواقيت على جهازك لتعذّر الاتصال بخدمة المواقيت.", "These times were calculated on your device because the times service didn't respond.", "Horaires calculés sur votre appareil, car le service d'horaires ne répond pas."],
  hijriAdjust: ["تعديل التاريخ الهجري", "Adjust Hijri date", "Ajuster la date hégirienne"],
  hijriHint: ["عدّله يومًا إذا اختلف عن الرؤية المعلنة في بلدك.", "Shift it if your country announced a different moon sighting.", "Décalez-la si votre pays a annoncé une autre observation de la lune."],
  // worship
  khatma: ["الختمة", "Khatma", "Khatma"],
  tasbeeh: ["المسبحة", "Tasbeeh", "Tasbih"],
  quiz: ["المسابقة", "Quiz", "Quiz"],
  challenges: ["تحديات اليوم", "Today's challenges", "Défis du jour"],
  badges: ["الإحصائيات والأوسمة", "Stats and badges", "Stats et badges"],
  quotes: ["معرض الاقتباسات", "Quote gallery", "Galerie de citations"],
  khatmaProgress: ["{n} من 30 جزءًا", "{n} of 30 juz", "{n} juz sur 30"],
  khatmaDone: ["ختمت القرآن. تقبّل الله منك.", "You finished the Quran. May Allah accept it.", "Vous avez terminé le Coran. Qu'Allah l'accepte."],
  newKhatma: ["ابدأ ختمة جديدة", "Start a new khatma", "Commencer une nouvelle khatma"],
  khatmas: ["ختمات مكتملة", "Khatmas finished", "Khatmas terminées"],
  target: ["الهدف", "Target", "Objectif"],
  round: ["الدورة", "Round", "Tour"],
  startQuiz: ["ابدأ المسابقة", "Start the quiz", "Commencer le quiz"],
  practice: ["تدرّب", "Practice", "S'entraîner"],
  quizIntro: ["خمسة أسئلة كل يوم. أجب عن أربعة على الأقل واحصل على نجمة.", "Five questions a day. Get four right to earn a star.", "Cinq questions par jour. Quatre bonnes réponses donnent une étoile."],
  quizSignIn: ["سجّل الدخول لتلعب من أجل النجوم. التدريب متاح للجميع.", "Sign in to play for stars. Practice is open to everyone.", "Connectez-vous pour jouer pour des étoiles. L'entraînement est ouvert à tous."],
  quizPlayed: ["لعبت مسابقة اليوم. عُد غدًا أو تدرّب الآن.", "You've played today's quiz. Come back tomorrow, or practice now.", "Vous avez déjà joué aujourd'hui. Revenez demain ou entraînez-vous."],
  submit: ["أرسل الإجابات", "Submit answers", "Envoyer les réponses"],
  quizScore: ["{a} من {b} صحيحة", "{a} of {b} correct", "{a} bonnes réponses sur {b}"],
  quizWon: ["أحسنت، حصلت على نجمة", "Well done, you earned a star", "Bravo, vous gagnez une étoile"],
  quizLost: ["تحتاج أربع إجابات صحيحة للحصول على نجمة. حاول غدًا.", "You need four correct answers for a star. Try again tomorrow.", "Il faut quatre bonnes réponses pour une étoile. Réessayez demain."],
  challengeNote: ["تُحدَّث كل يوم عند منتصف الليل.", "New challenges every day at midnight.", "Nouveaux défis chaque jour à minuit."],
  locked: ["لم يتحقق بعد", "Not earned yet", "Pas encore obtenu"],
  earned: ["تحقق", "Earned", "Obtenu"],
  // auth / profile
  signIn: ["تسجيل الدخول", "Sign in", "Connexion"],
  signInGoogle: ["الدخول بحساب Google", "Continue with Google", "Continuer avec Google"],
  signOut: ["تسجيل الخروج", "Sign out", "Se déconnecter"],
  signInWhy: ["سجّل الدخول لتجمع النجوم وتحفظ ولايتك.", "Sign in to collect stars and save your wilaya.", "Connectez-vous pour collecter des étoiles et enregistrer votre wilaya."],
  signInFailed: ["تعذّر تسجيل الدخول. أعد المحاولة.", "Sign-in didn't work. Try again.", "La connexion a échoué. Réessayez."],
  stars: ["النجوم", "Stars", "Étoiles"],
  starsForever: ["نجومك دائمة: لا تنقص ولا تنتهي.", "Your stars are permanent: they never decrease or expire.", "Vos étoiles sont définitives : elles ne diminuent ni n'expirent jamais."],
  starGained: ["نجمة جديدة! لديك الآن {n}", "A new star! You now have {n}", "Nouvelle étoile ! Vous en avez {n}"],
  starGainedSub: ["بارك الله في جهدك", "May Allah bless your effort", "Qu'Allah bénisse vos efforts"],
  chime: ["صوت عند الحصول على نجمة", "Sound when I earn a star", "Son quand je gagne une étoile"],
  timeInApp: ["وقت الاستخدام", "Time in app", "Temps d'utilisation"],
  wilaya: ["الولاية", "Wilaya", "Wilaya"],
  demoTitle: ["وضع تجريبي محلي", "Local demo", "Démo locale"],
  demoText: ["قاعدة البيانات غير موصولة. البيانات هنا وهمية ومحفوظة على هذا الجهاز فقط.", "No database is connected. The data here is made up and stays on this device.", "Aucune base de données connectée. Ces données sont fictives et restent sur cet appareil."],
  demoUser: ["جرّب كمستخدم", "Try as a user", "Essayer en utilisateur"],
  demoAdmin: ["جرّب كمدير", "Try as an admin", "Essayer en admin"],
  // admin
  noAccess: ["هذه الصفحة للمديرين فقط.", "This page is for admins only.", "Cette page est réservée aux admins."],
  totalUsers: ["إجمالي المستخدمين", "Total users", "Utilisateurs"],
  onlineNow: ["متصل الآن", "Online now", "En ligne"],
  totalTime: ["إجمالي وقت الاستخدام", "Total usage time", "Temps d'utilisation total"],
  totalStars: ["النجوم الممنوحة", "Stars awarded", "Étoiles attribuées"],
  users: ["المستخدمون", "Users", "Utilisateurs"],
  searchUsers: ["ابحث بالاسم أو البريد", "Search by name or email", "Rechercher par nom ou e-mail"],
  allWilayas: ["كل الولايات", "All wilayas", "Toutes les wilayas"],
  onlineOnly: ["المتصلون فقط", "Online only", "En ligne seulement"],
  fullName: ["الاسم الكامل", "Full name", "Nom complet"],
  email: ["البريد", "Email", "E-mail"],
  lastSeen: ["آخر ظهور", "Last seen", "Dernière visite"],
  never: ["لم يدخل بعد", "Never", "Jamais"],
  sendStar: ["أرسل نجمة", "Send star", "Envoyer une étoile"],
  sendStarTo: ["أرسل نجمة إلى {n}", "Send a star to {n}", "Envoyer une étoile à {n}"],
  starNote: ["ملاحظة (اختيارية)", "Note (optional)", "Note (facultative)"],
  starNotePh: ["مثال: بارك الله فيك على ختمتك", "For example: well done on your khatma", "Par exemple : bravo pour votre khatma"],
  starPermanent: ["لا يمكن التراجع عن النجمة بعد إرسالها.", "A star can't be taken back once sent.", "Une étoile envoyée ne peut pas être retirée."],
  starSent: ["تم إرسال النجمة", "Star sent", "Étoile envoyée"],
  starFailed: ["لم تُرسل النجمة. أعد المحاولة.", "The star wasn't sent. Try again.", "L'étoile n'a pas été envoyée. Réessayez."],
  cancel: ["إلغاء", "Cancel", "Annuler"],
  audit: ["سجل النجوم", "Star log", "Journal des étoiles"],
  noLogs: ["لم تُرسل أي نجمة بعد.", "No stars sent yet.", "Aucune étoile envoyée."],
  from: ["من", "from", "de"],
  autoQuiz: ["المسابقة اليومية", "Daily quiz", "Quiz du jour"],
  pageOf: ["صفحة {a} من {b}", "Page {a} of {b}", "Page {a} sur {b}"],
  // about
  aboutText: ["تطبيق إسلامي يجمع القرآن والتفسير والقصص والأذكار والحديث ومواقيت الصلاة في مكان واحد.", "One place for the Quran, tafsir, stories, adhkar, hadith and prayer times.", "Un seul endroit pour le Coran, le tafsir, les récits, les adhkar, les hadiths et les horaires de prière."],
  founder: ["المؤسس", "Founder", "Fondateur"],
  cofounder: ["الشريك المؤسس والمدير", "Co-founder and manager", "Cofondateur et gérant"],
  collaborator: ["متعاون", "Collaborator", "Collaborateur"],
  author: ["مؤلف الكتب والأدلة", "Author of the books and guides", "Auteur des livres et guides"],
  contact: ["تواصل معنا", "Contact us", "Nous contacter"],
  dataSources: ["مصادر المحتوى", "Where the content comes from", "Sources du contenu"],
  notFound: ["هذه الصفحة غير موجودة.", "This page doesn't exist.", "Cette page n'existe pas."],
  crashed: ["حدث خلل في هذه الصفحة. أعد تحميلها.", "This page hit a problem. Reload it.", "Cette page a rencontré un problème. Rechargez-la."],
  reload: ["إعادة التحميل", "Reload", "Recharger"],
} satisfies Record<string, L3>;

export type TKey = keyof typeof dict;
/** ar-DZ formats numbers with the 0-9 digits used in Algeria. */
export const LOCALE: Record<Lang, string> = { ar: "ar-DZ", en: "en-GB", fr: "fr-FR" };

export function translate(lang: Lang, key: TKey, vars?: Record<string, string | number>): string {
  let s: string = dict[key][LANG_INDEX[lang]];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

export function useT() {
  const lang = useSettings((s) => s.lang);
  return {
    lang,
    dir: lang === "ar" ? ("rtl" as const) : ("ltr" as const),
    /** List separator: the Arabic comma faces the other way. */
    sep: lang === "ar" ? "، " : ", ",
    t: (key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
    pick: (v: L3) => v[LANG_INDEX[lang]],
  };
}

/** "3h 12m" in the interface language. */
/** Arabic uses the plural only for 3 to 10: "7 آيات" but "286 آية". Every surah has at least 3 verses. */
export function verseCount(n: number, lang: Lang): string {
  const word = { ar: n % 100 >= 3 && n % 100 <= 10 ? "آيات" : "آية", en: "verses", fr: "versets" }[lang];
  return `${n} ${word}`;
}

export function formatDuration(totalSeconds: number, lang: Lang): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  return lang === "ar" ? `${h}س ${m}د` : `${h}h ${m}m`;
}

export function timeAgo(iso: string, lang: Lang, now = Date.now()): string {
  const s = Math.round((new Date(iso).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: "auto" });
  const a = Math.abs(s);
  if (a < 60) return rtf.format(Math.min(0, s), "second");
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
}
