import { create } from "zustand";
import { applyAppearance, useSettings } from "./settings";

/** Quiet reading: dark, without the header, menus or notices, and the screen stays on. Not remembered between visits. */
export const useFocusMode = create<{ on: boolean; setOn: (on: boolean) => void }>((set, get) => ({
  on: false,
  setOn: (on) => {
    if (on === get().on) return;
    set({ on });
    if (on) document.documentElement.classList.add("dark");
    else applyAppearance(useSettings.getState());
  },
}));
