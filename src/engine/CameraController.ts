import { OrthographicCamera, Spherical, Vector3 } from 'three';
import type { OrbitControls } from 'three-stdlib';

import {
  cameraConfig as cfg,
  clampZoom,
  degrees,
  fitZoom,
  normalizeAzimuth,
  radians,
  shortestTurn,
  turnStep,
} from './cameraMath';

export interface CameraState {
  azimuthDeg: number;
  elevationDeg: number;
  zoom: number;
  target: [number, number, number];
}

export class CameraController {
  private remaining = 0;
  private fitted = false;
  private readonly center: Vector3;
  private readonly offset = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor(
    private readonly camera: OrthographicCamera,
    private readonly orbit: OrbitControls,
    private readonly width: number,
    private readonly depth: number,
    private readonly viewport: () => { width: number; height: number },
  ) {
    this.center = new Vector3(width / 2, 0, depth / 2);
  }

  getState(): CameraState {
    return {
      azimuthDeg: normalizeAzimuth(degrees(this.orbit.getAzimuthalAngle())),
      elevationDeg: 90 - degrees(this.orbit.getPolarAngle()),
      zoom: this.camera.zoom,
      target: this.orbit.target.toArray(),
    };
  }

  cancelTurn() {
    this.remaining = 0;
  }

  // Consume the controls' residual deltas, preserving the visible pose.
  private stopInertia() {
    const position = this.camera.position.clone(),
      target = this.orbit.target.clone();
    this.orbit.enableDamping = false;
    this.orbit.update();
    this.camera.position.copy(position);
    this.orbit.target.copy(target);
    this.orbit.update();
    this.orbit.enableDamping = true;
  }

  rotateBy(delta: number) {
    if (!Number.isFinite(delta)) throw new RangeError('Angle must be finite');
    this.stopInertia();
    this.remaining += delta;
  }

  rotateTo(angle: number) {
    this.cancelTurn();
    this.rotateBy(shortestTurn(this.getState().azimuthDeg, angle));
  }

  update(dt: number) {
    const target = this.orbit.target;

    if (this.remaining) {
      const step = turnStep(this.remaining, dt);
      this.remaining -= step;
      this.camera.position.sub(target).applyAxisAngle(this.up, radians(step)).add(target);
      this.orbit.update();
    }

    // Keep the central ray on the plot, including after rotating around a raised pan target.
    const direction = this.offset.copy(this.camera.position).sub(target);
    const slopeX = direction.x / direction.y,
      slopeZ = direction.z / direction.y;
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const maxY = Math.min(this.width, this.depth) * cfg.panHeightFraction;
    const y = clamp(target.y, -maxY, maxY);
    // Domain upper bounds are exclusive. Leave the central ray inside the last cell.
    const inset = Math.min(0.001, this.width / 2, this.depth / 2);
    const x = clamp(target.x - target.y * slopeX, inset, this.width - inset) + y * slopeX;
    const z = clamp(target.z - target.y * slopeZ, inset, this.depth - inset) + y * slopeZ;
    const shift = this.offset.set(x - target.x, y - target.y, z - target.z);

    if (shift.lengthSq() > 1e-20) {
      target.add(shift);
      this.camera.position.add(shift);
      this.orbit.update();
    }
  }

  private applyZoom(value: number) {
    this.camera.zoom = clampZoom(value, this.orbit.minZoom, this.orbit.maxZoom);
    this.camera.updateProjectionMatrix();
  }

  setZoom(value: number) {
    this.applyZoom(value);
    this.cancelTurn();
  }

  resize() {
    const view = this.viewport();
    if (view.width <= 0 || view.height <= 0) return;
    const state = this.getState();
    const fit = fitZoom(this.width, this.depth, view, state.azimuthDeg, state.elevationDeg);
    const home =
      Math.min(view.width, view.height) / (cfg.homeSpan * Math.max(this.width, this.depth));
    const zoom = this.fitted ? fit : Math.min(home, fit);
    this.orbit.minZoom = Math.min(cfg.minZoom, zoom);
    this.orbit.maxZoom = cfg.maxZoom;
    this.applyZoom(zoom);
  }

  reset() {
    this.cancelTurn();
    this.stopInertia();
    this.fitted = false;
    this.orbit.target.copy(this.center);
    const radius = Math.max(2, Math.max(this.width, this.depth) * Math.sqrt(3));

    this.camera.position
      .setFromSpherical(new Spherical(radius, radians(90 - cfg.elevation), radians(cfg.azimuth)))
      .add(this.center);

    this.orbit.update();
    this.resize();
  }

  fitToSpace() {
    this.cancelTurn();
    this.stopInertia();
    this.fitted = true;
    this.camera.position.sub(this.orbit.target).add(this.center);
    this.orbit.target.copy(this.center);
    this.orbit.update();
    this.resize();
  }
}
