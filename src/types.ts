export type DisplayKind = "led" | "lcd" | "departure";
export type Project = {
  id: string; name: string; kind: DisplayKind; destination: string; service: string;
  line: string; nextStation: string; nextEnglish: string; platform: string;
  time: string; color: string; accent: string; background: string;
  scrollSpeed: number; dotSize: number; dotColumns: number; dotRows: number; textScale: number; textOffsetY: number; showEnglish: boolean; updatedAt: string;
};
export const makeProject = (kind: DisplayKind = "led"): Project => ({
  id: crypto.randomUUID(), name: "新しい表示器", kind, destination: "東京", service: "快速",
  line: "中央線", nextStation: "新宿", nextEnglish: "Shinjuku", platform: "3",
  time: "15:42", color: "#ff9d32", accent: "#f4d35e", background: "#090b0e",
  scrollSpeed: 36, dotSize: 4, dotColumns: 112, dotRows: 27, textScale: 100, textOffsetY: 0, showEnglish: true, updatedAt: new Date().toISOString()
});