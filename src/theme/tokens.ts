import type { MaterialSpec, MaterialType } from "../engine/types.ts";

export const STAGE_W = 1000;
export const STAGE_H = 700;

export const TOKENS = {
  surround: "#111522",
  paper: "#191E30",
  tray: "rgba(25, 30, 48, 0.78)",
  trayWell: "#131726",
  trayHover: "#292F47",
  border: "rgba(137, 129, 159, 0.24)",
  borderStrong: "rgba(137, 129, 159, 0.42)",
  ink: "#EAE6EC",
  inkSoft: "#C8C2D0",
  slate: "#968FAD",
  accent: "#C5A77C",
  accentDark: "#9E8158",
  accentTint: "rgba(197, 167, 124, 0.16)",
  shadowContact: "rgba(10, 12, 22, 0.42)",
  shadowFloat: "rgba(10, 12, 22, 0.32)",
  guideStroke: "rgba(181, 176, 189, 0.24)",
  ringIdle: "#9E8768",
  ringActive: "#D4CED1",
  splitterFill: "#5C567A",
  splitterStroke: "#D4CED1",
} as const;

export const FONTS = {
  sans: '"Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
} as const;

export const MATERIALS: Record<MaterialType, MaterialSpec> = {
  marimba: {
    id: "marimba",
    color: "#B38D6A",
    darkEdge: "#4A3728",
    bevelColor: "#6E523C",
    borderColor: "#C8A482",
    highlightColor: "#E6D2BE",
    grainColor: "#8C6A4E",
    restitution: 0.84,
    thickness: 12,
  },
  brass: {
    id: "brass",
    color: "#C5A77C",
    darkEdge: "#4F402B",
    bevelColor: "#7A6344",
    borderColor: "#D8BE98",
    highlightColor: "#EFE2CE",
    grainColor: "#9E825B",
    restitution: 0.92,
    thickness: 10,
  },
  ceramic: {
    id: "ceramic",
    color: "#9A91B5",
    darkEdge: "#36324A",
    bevelColor: "#544E70",
    borderColor: "#B7AFCF",
    highlightColor: "#E6E1F0",
    grainColor: "#7A7296",
    restitution: 0.86,
    thickness: 11,
  },
  bass: {
    id: "bass",
    color: "#71849A",
    darkEdge: "#26303D",
    bevelColor: "#3E4D61",
    borderColor: "#92A4B8",
    highlightColor: "#CBD6E2",
    grainColor: "#56687D",
    restitution: 0.76,
    thickness: 15,
  },
};
