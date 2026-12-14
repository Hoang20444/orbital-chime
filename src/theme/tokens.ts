import type { MaterialSpec, MaterialType } from "../engine/types.ts";

export const STAGE_W = 1000;
export const STAGE_H = 700;

export const TOKENS = {
  surround: "#0E0E10",
  paper: "#151518",
  tray: "rgba(18, 18, 21, 0.93)",
  trayWell: "#101013",
  trayHover: "#25252A",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.11)",
  ink: "#F5F5F7",
  inkSoft: "#D4D4D8",
  slate: "#9898A0",
  accent: "#D5BE97",
  accentDark: "#AE9468",
  accentTint: "rgba(213, 190, 151, 0.13)",
  shadowContact: "rgba(0, 0, 0, 0.48)",
  shadowFloat: "rgba(0, 0, 0, 0.36)",
  guideStroke: "rgba(255, 255, 255, 0.18)",
  ringIdle: "#9E8768",
  ringActive: "#E4E4E7",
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
