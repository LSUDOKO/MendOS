/** Read-aloud via Web Speech. Works offline when a local voice is installed. */
export function speak(text: string, onEnd?: () => void) {
  if (!("speechSynthesis" in window)) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en";
  const local = speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith("en"));
  if (local) u.voice = local;
  if (onEnd) u.onend = u.onerror = () => onEnd();
  speechSynthesis.speak(u);
  return true;
}
