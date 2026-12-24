/** Chrome silently stops long utterances after about 15 seconds, so text is spoken in short sentences. */
export function splitForSpeech(text: string, max = 180): string[] {
  const out: string[] = [];
  for (const sentence of text.replace(/\s+/g, " ").match(/[^.!?؟؛;:]+[.!?؟؛;:]*/g) ?? []) {
    let rest = sentence.trim();
    while (rest.length > max) {
      const window = rest.slice(0, max);
      const cut = Math.max(window.lastIndexOf("،"), window.lastIndexOf(","));
      const at = cut > max / 3 ? cut + 1 : window.lastIndexOf(" ") > 0 ? window.lastIndexOf(" ") : max;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}
