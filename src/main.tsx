import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/amiri-quran/arabic-400.css";
import "@fontsource-variable/cairo";
import "./index.css";
import { lazy, StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { Empty } from "./components/common";
import { ErrorBoundary, Layout } from "./components/Layout";
import { useT } from "./lib/i18n";
import { native } from "./lib/offline";
import Home from "./pages/Home";
import { applyAppearance, isDark, useSettings } from "./store/settings";

const Quran = lazy(() => import("./pages/Quran"));
const Reader = lazy(() => import("./pages/Reader"));
const Tafsir = lazy(() => import("./pages/Tafsir"));
const Stories = lazy(() => import("./pages/Stories"));
const StoryPage = lazy(() => import("./pages/StoryPage"));
const Adhkar = lazy(() => import("./pages/Adhkar"));
const Hadith = lazy(() => import("./pages/Hadith"));
const Prayer = lazy(() => import("./pages/Prayer"));
const Worship = lazy(() => import("./pages/Worship"));
const Profile = lazy(() => import("./pages/Profile"));
const Admin = lazy(() => import("./pages/Admin"));
const About = lazy(() => import("./pages/About"));

const NotFound = () => <Empty>{useT().t("notFound")}</Empty>;

function App() {
  const { lang, theme } = useSettings();
  const { dir } = useT();
  useEffect(() => {
    applyAppearance({ lang, theme });
    if (theme) return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const update = () => applyAppearance({ lang, theme });
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [lang, theme]);
  return (
    <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="quran" element={<Quran />} />
            <Route path="quran/:scope/:n" element={<Reader />} />
            <Route path="tafsir" element={<Tafsir />} />
            <Route path="stories" element={<Stories />} />
            <Route path="stories/:id" element={<StoryPage />} />
            <Route path="adhkar" element={<Adhkar />} />
            <Route path="hadith" element={<Hadith />} />
            <Route path="prayer" element={<Prayer />} />
            <Route path="worship" element={<Worship />} />
            <Route path="profile" element={<Profile />} />
            <Route path="admin" element={<Admin />} />
            <Route path="about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      <Toaster position="top-center" mobileOffset={{ top: "calc(var(--safe-top) + 16px)" }} dir={dir} theme={isDark(theme) ? "dark" : "light"} richColors toastOptions={{ style: { fontFamily: "inherit" } }} />
    </BrowserRouter>
  );
}

if (import.meta.env.PROD && !native && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); // the site works without it, only not offline

createRoot(document.getElementById("root")!).render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>);
