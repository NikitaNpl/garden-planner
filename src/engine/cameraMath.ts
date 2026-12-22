import { MOUSE, TOUCH } from 'three';

export const cameraConfig = {
  azimuth: 45,
  elevation: (Math.asin(1 / Math.sqrt(3)) * 180) / Math.PI,
  minElevation: 25,
  maxElevation: 70,
  turn: 90,
  turnRate: 12,
  settleDegrees: 0.1,
  damping: 0.12,
  homeSpan: 1.7,
  padding: 1.12,
  maxZoom: 180,
  minZoom: 8,
  panSpeed: 1,
  panHeightFraction: 0.2,
  zoomSpeed: 1,
  rotateSpeed: 1,
  mouseButtons: { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN },
  touches: { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN },
} as const;

export const radians = (deg: number) => (deg * Math.PI) / 180;
export const degrees = (rad: number) => (rad * 180) / Math.PI;
export const normalizeAzimuth = (deg: number) => ((deg % 360) + 360) % 360;
export const shortestTurn = (from: number, to: number) => normalizeAzimuth(to - from + 180) - 180;

export function turnStep(remaining: number, dt: number) {
  return Math.abs(remaining) < cameraConfig.settleDegrees
    ? remaining
    : remaining * -Math.expm1(-cameraConfig.turnRate * dt);
}

export function clampZoom(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) throw new RangeError('Zoom must be finite');

  return Math.min(max, Math.max(min, value));
}

export function fitZoom(
  width: number,
  depth: number,
  viewport: { width: number; height: number },
  azimuth: number,
  elevation: number,
) {
  const sin = Math.abs(Math.sin(radians(azimuth)));
  const cos = Math.abs(Math.cos(radians(azimuth)));
  const e = radians(elevation);
  // Symmetric vertical clearance around the ground target for plateau and demo meshes.
  const clearance = width >= 10 && depth >= 10 ? 2.2 : 0.7;
  const horizontal = width * cos + depth * sin;
  const vertical = (width * sin + depth * cos) * Math.sin(e) + 2 * clearance * Math.cos(e);

  return Math.min(viewport.width / horizontal, viewport.height / vertical) / cameraConfig.padding;
}
