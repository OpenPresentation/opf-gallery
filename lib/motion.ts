// The gallery's own motion graphics. Client-safe: records only. The files are in the public store (docs/picture-store.md).
import motionData from "@/data/motion.json";
import type { StockFile } from "@/lib/stock-items";

export type MotionGround = "light" | "dark";
export interface MotionClip {
  id: string; name: string; category: string; description: string; tags: string[];
  width: number; height: number; seconds: number;
  /** A clip that repeats without a jump. The others play once. */
  loop: boolean;
  /** The ready-made background whose picture is the clip's last frame. */
  endsOn?: string;
  license: string;
  files: Record<MotionGround, Record<"video" | "still", StockFile & { sha256: string }>>;
}

export const MOTION_BASE_URL = "https://media.opf.gallery/";
export const motionClips = motionData.items as MotionClip[];
/** The color scheme the clips are filmed in, and its two background colors. */
export const motionScheme = motionData.colorScheme;
export const motionVariants: Record<MotionGround, string> = { light: "light1", dark: "dark2" };
export const motionCategories: Record<string, string> = { objects: "Objects", concepts: "Concepts", openers: "Openers" };
export const motionPath = ({ id }: Pick<MotionClip, "id">) => `/motion/${id}`;
export const motionUrl = (file: StockFile) => `${MOTION_BASE_URL}${file.key}`;
export const motionCredit = (clip: Pick<MotionClip, "id" | "name">) => `${clip.name}, from OPF Motion Graphics: https://opf.gallery${motionPath(clip)}`;
