import { BookOpen, CalendarHeart, HandHeart, Mic, NotebookPen, PenLine, TrainFront, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  exam_scribe: PenLine,
  reader: BookOpen,
  travel_escort: TrainFront,
  audiobook_recording: Mic,
  assignment_support: NotebookPen,
  event_help: CalendarHeart,
  other: HandHeart,
};

export function CategoryIcon({ categoryKey, className }: { categoryKey: string; className?: string }) {
  const Icon = ICONS[categoryKey] ?? HandHeart;
  return <Icon className={className} aria-hidden="true" />;
}

export const CATEGORY_KEYS = Object.keys(ICONS);
