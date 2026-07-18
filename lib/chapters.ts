export interface ChapterConfig {
  id: string;
  name: string;
  startMinutes: number;
  bgGradient: string;
  textClass: string;
}

export const CHAPTERS: ChapterConfig[] = [
  {
    id: "fri",
    name: "Friday Evening",
    startMinutes: 0,
    bgGradient: "linear-gradient(180deg, #1e1b4b 0%, #172554 100%)",
    textClass: "text-blue-200",
  },
  {
    id: "sat_night",
    name: "Saturday Night",
    startMinutes: 250,
    bgGradient: "#000000",
    textClass: "text-gray-300",
  },
  {
    id: "sat",
    name: "Saturday",
    startMinutes: 860,
    bgGradient: "linear-gradient(180deg, #1e293b 0%, #334155 100%)",
    textClass: "text-slate-200",
  },
  {
    id: "sun",
    name: "Sunday",
    startMinutes: 1820,
    bgGradient: "linear-gradient(180deg, #2e1065 0%, #4c1d95 100%)",
    textClass: "text-violet-200",
  },
  {
    id: "mon",
    name: "Monday Morning",
    startMinutes: 3260,
    bgGradient:
      "linear-gradient(180deg, #7c2d12 0%, #9f1239 30%, #312e81 100%)",
    textClass: "text-orange-200",
  },
];

const CHAPTER_TAGS = CHAPTERS.map((ch) => ch.id);

export function getChapter(elapsedMinutes: number): ChapterConfig {
  let chapter = CHAPTERS[0];
  for (const ch of CHAPTERS) {
    if (elapsedMinutes >= ch.startMinutes) {
      chapter = ch;
    }
  }
  return chapter;
}

export function getAdjacentChapterIds(chapterId: string): string[] {
  const idx = CHAPTERS.findIndex((ch) => ch.id === chapterId);
  const adjacent: string[] = [chapterId];
  if (idx > 0) adjacent.push(CHAPTERS[idx - 1].id);
  if (idx < CHAPTERS.length - 1) adjacent.push(CHAPTERS[idx + 1].id);
  return adjacent;
}

export function isValidChapterTag(tag: string): boolean {
  return CHAPTER_TAGS.includes(tag);
}

export function isCardAllowedInChapter(
  cardTags: string[] | undefined,
  elapsedMinutes: number
): boolean {
  if (!cardTags || cardTags.length === 0) return true;

  const chapterIds = cardTags.filter((t) => CHAPTER_TAGS.includes(t));
  if (chapterIds.length === 0) return true;

  const currentChapter = getChapter(elapsedMinutes);
  const allowed = getAdjacentChapterIds(currentChapter.id);

  return chapterIds.some((id) => allowed.includes(id));
}
