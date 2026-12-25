import { create } from "zustand";
import { EMPTY_CONTENT, loadPublic, type PublicContent } from "@/lib/content";

export const usePublic = create<PublicContent & { refresh: () => Promise<void> }>((set) => ({
  ...EMPTY_CONTENT,
  refresh: async () => set(await loadPublic()),
}));
