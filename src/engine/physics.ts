import type { BackgroundThemeId } from "../theme/backgroundThemes.ts";
import { MATERIALS, STAGE_H, STAGE_W } from "../theme/tokens.ts";
import { computeWorldFieldForce, getWorldMechanic } from "../theme/worldMechanics.ts";
import {
  buildRailGeometry,
  computeDualRailSupportHeight,
  projectPointOntoRail,
  type RailGeometry,
} from "./railGeometry.ts";
import type {
  BarPiece,
  Marble,
  PhysicsEvent,
  TransferRailPiece,
  Vec2,
  WorldState,
} from "./types.ts";

export interface StepFixedOptions {
  worldId?: BackgroundThemeId;
  worldPhysicsEnabled?: boolean;
  worldPulseEnergy?: number;
  allowRepeatEmit?: boolean;
}

export const FIXED_DT = 1 / 120;
export const GRAVITY = 460;
export const MAX_SPEED = 900;
export const MARBLE_RADIUS = 8;
export const MAX_MARBLES = 36;
const RING_CHARGE_DECAY_SEC = 4.2;
const RING_WIN_HOLD_SEC = 0.45;

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function barLength(bar: Pick<BarPiece, "ax" | "ay" | "bx" | "by">): number {
  return Math.hypot(bar.bx - bar.ax, bar.by - bar.ay);
}

export function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { cx: number; cy: number; t: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  if (len2 < 1e-6) {
    return { cx: ax, cy: ay, t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2));
  return { cx: ax + abx * t, cy: ay + aby * t, t };
}

function clampSpeed(m: Marble): void {
  const sp = Math.hypot(m.vx, m.vy);
  if (sp > MAX_SPEED) {
    const scale = MAX_SPEED / sp;
    m.vx *= scale;
    m.vy *= scale;
  }
}

/**
 * Resolves continuous upper-surface rolling contact against the twin front/back cylindrical
 * support rods so the marble visibly rests ON TOP of both rails and never enters between them.
 */
export function resolveMarbleOnDualRail(
  body: { x: number; y: number; vx: number; vy: number; radius: number },
  rail: TransferRailPiece,
  geom: RailGeometry,
  dt: number,
  _wasRiding = false
): { onRail: boolean; t: number; hitPoint?: Vec2 } {
  const pad = body.radius + geom.supportHeight + 16;
  if (
    body.x < geom.bounds.minX - pad ||
    body.x > geom.bounds.maxX + pad ||
    body.y < geom.bounds.minY - pad ||
    body.y > geom.bounds.maxY + pad
  ) {
    return { onRail: false, t: 0 };
  }

  const supportH = computeDualRailSupportHeight(
    body.radius,
    geom.rodRadius,
    geom.railSpacing
  );
  const solidR = body.radius + geom.rodRadius;
  let hitPoint: Vec2 | undefined;
  let maxImpact = 38;

  // Two micro-passes guarantee zero penetration & zero facet jitter on curved V transitions
  for (let pass = 0; pass < 2; pass++) {
    const proj = projectPointOntoRail(geom, body.x, body.y);
    if (pass === 0 && proj.dist > solidR + 6) {
      return { onRail: false, t: proj.t };
    }
    const pastExit =
      proj.t >= 0.999 &&
      (body.x - geom.exitPoint.x) * geom.exitTangent.x +
        (body.y - geom.exitPoint.y) * geom.exitTangent.y >
        0;
    const beforeEntry =
      proj.t <= 0.001 &&
      (body.x - geom.entryPoint.x) * geom.entryTangent.x +
        (body.y - geom.entryPoint.y) * geom.entryTangent.y <
        0;

    if (!pastExit && !beforeEntry) {
      if (proj.signedUpDist >= -geom.rodRadius * 0.35 && proj.signedUpDist < supportH) {
        // Upper Dual-Support Saddle: seat strictly ON TOP of both front and back rods
        const overlap = supportH - proj.signedUpDist;
        body.x += proj.upNormal.x * overlap;
        body.y += proj.upNormal.y * overlap;

        const vn = body.vx * proj.upNormal.x + body.vy * proj.upNormal.y;
        if (vn < 0) {
          const imp = -vn;
          if (imp > maxImpact) {
            maxImpact = imp;
            hitPoint = proj.closest;
          }
          // Smooth tangential seating for gentle entry, realistic glass-on-steel elastic rebound for steep vertical drops
          const restitution = imp <= 105 ? 0 : Math.min(0.36, (imp - 105) * 0.0022);
          body.vx -= (1 + restitution) * vn * proj.upNormal.x;
          body.vy -= (1 + restitution) * vn * proj.upNormal.y;
        }

        // Dual-rod wedge rolling resistance proportional to contact normal geometry
        const wedge = solidR / Math.max(4, supportH);
        const baseDamp = rail.boost < 0 ? 0.00058 : 0.00028;
        const damp = Math.max(0.9965, 1 - baseDamp * wedge);
        body.vx *= damp;
        body.vy *= damp;
      } else if (
        proj.signedUpDist < -geom.rodRadius * 0.35 &&
        Math.abs(proj.signedUpDist) < solidR
      ) {
        // Solid underside deflection so marbles from below bounce off cleanly
        const overlap = solidR - Math.abs(proj.signedUpDist);
        body.x -= proj.upNormal.x * overlap;
        body.y -= proj.upNormal.y * overlap;
        const vn = body.vx * proj.upNormal.x + body.vy * proj.upNormal.y;
        if (vn > 0) {
          const restitution = 0.34;
          body.vx -= (1 + restitution) * vn * proj.upNormal.x;
          body.vy -= (1 + restitution) * vn * proj.upNormal.y;
        }
      }
    } else if (!pastExit) {
      // Rounded endpoint cap smooth catch/transition
      const capR = proj.signedUpDist >= 0 ? supportH : solidR;
      if (proj.dist < capR && proj.dist > 1e-5) {
        const nx = (body.x - proj.closest.x) / proj.dist;
        const ny = (body.y - proj.closest.y) / proj.dist;
        const overlap = capR - proj.dist;
        body.x += nx * overlap;
        body.y += ny * overlap;
        const vn = body.vx * nx + body.vy * ny;
        if (vn < 0) {
          const imp = -vn;
          const restitution =
            proj.signedUpDist >= 0
              ? imp <= 105
                ? 0
                : Math.min(0.32, (imp - 105) * 0.002)
              : 0.28;
          body.vx -= (1 + restitution) * vn * nx;
          body.vy -= (1 + restitution) * vn * ny;
        }
      }
    }
  }

  const finalProj = projectPointOntoRail(geom, body.x, body.y);
  const onRail =
    finalProj.t > 0.008 &&
    finalProj.t < 0.992 &&
    finalProj.signedUpDist >= supportH - 1.5 &&
    finalProj.signedUpDist <= supportH + 2.5;

  if (onRail) {
    const vDotT = body.vx * finalProj.tangent.x + body.vy * finalProj.tangent.y;
    if (rail.boost > 0) {
      const dir = Math.abs(vDotT) < 18 ? 1 : vDotT >= 0 ? 1 : -1;
      const speedAlong = vDotT * dir;
      if (speedAlong < 440) {
        const accel = rail.boost * 520 * dt;
        body.vx += finalProj.tangent.x * dir * accel;
        body.vy += finalProj.tangent.y * dir * accel;
      }
    } else if (rail.boost < 0) {
      // Smooth downhill/basin eddy-brake: calms fast drops on entry/valley while leaving upward launch ramps slick
      const brakeMag = Math.min(0.65, -rail.boost);
      const targetCruise = Math.max(172, 330 - brakeMag * 210);
      const isClimbing = finalProj.tangent.y < -0.15;
      if (!isClimbing && vDotT > targetCruise) {
        const excess = vDotT - targetCruise;
        const decel = Math.min(excess, excess * (2.8 + brakeMag * 5.2) * dt);
        body.vx -= finalProj.tangent.x * decel;
        body.vy -= finalProj.tangent.y * decel;
      }
    }
  }

  return { onRail, t: finalProj.t, hitPoint };
}

export function stepFixed(
  world: WorldState,
  isPlaying: boolean,
  options?: StepFixedOptions
): PhysicsEvent[] {
  const events: PhysicsEvent[] = [];

  // Visual spring oscillation & bulb illumination decay update smoothly every fixed tick
  for (const bar of world.bars) {
    const amp = bar.flexOffset ?? 0;
    const vel = bar.flexVel ?? 0;
    if (Math.abs(amp) > 0.005 || Math.abs(vel) > 0.005) {
      const k = 320;
      const damp = 14;
      const acc = -k * amp - damp * vel;
      const nextVel = vel + acc * FIXED_DT;
      const nextAmp = amp + nextVel * FIXED_DT;
      bar.flexVel = nextVel;
      bar.flexOffset = nextAmp;
    } else {
      bar.flexOffset = 0;
      bar.flexVel = 0;
    }
    if (bar.glow && bar.glow > 0) {
      bar.glow = Math.max(0, bar.glow - FIXED_DT * 1.55);
    }
  }

  for (const b of world.bumpers) {
    if (b.pulse && b.pulse > 0) b.pulse = Math.max(0, b.pulse - FIXED_DT * 2.1);
  }
  for (const s of world.splitters) {
    if (s.pulse && s.pulse > 0) s.pulse = Math.max(0, s.pulse - FIXED_DT * 2.0);
  }
  for (const e of world.emitters) {
    if (e.pulse && e.pulse > 0) e.pulse = Math.max(0, e.pulse - FIXED_DT * 3.4);
  }
  for (const r of world.rings) {
    if (r.pulse && r.pulse > 0) r.pulse = Math.max(0, r.pulse - FIXED_DT * 2.4);
  }
  const rails = world.rails ?? [];
  for (const rail of rails) {
    if (rail.activeGlow && rail.activeGlow > 0) {
      rail.activeGlow = Math.max(0, rail.activeGlow - FIXED_DT * 2.4);
    }
    if (rail.exitPulse && rail.exitPulse > 0) {
      rail.exitPulse = Math.max(0, rail.exitPulse - FIXED_DT * 3.2);
    }
    if (rail.hitFlash && rail.hitFlash > 0) {
      rail.hitFlash = Math.max(0, rail.hitFlash - FIXED_DT * 4.5);
    }
  }
  const railGeoms =
    rails.length > 0 ? rails.map((r) => ({ rail: r, geom: buildRailGeometry(r) })) : [];

  // Update visual ripples and note popups
  for (let i = world.ripples.length - 1; i >= 0; i--) {
    world.ripples[i].age += FIXED_DT;
    if (world.ripples[i].age >= world.ripples[i].duration) {
      world.ripples.splice(i, 1);
    }
  }
  for (let i = world.popups.length - 1; i >= 0; i--) {
    world.popups[i].age += FIXED_DT;
    if (world.popups[i].age >= world.popups[i].duration) {
      world.popups.splice(i, 1);
    }
  }

  if (!isPlaying) {
    return events;
  }

  // Advance beat clock & spawn marbles cleanly on beat boundaries
  const beatsPerSec = world.bpm / 60;
  world.beatClock += beatsPerSec * FIXED_DT;

  const allowRepeatEmit = options?.allowRepeatEmit ?? true;
  for (const em of world.emitters) {
    if (world.beatClock >= em.nextEmitBeat - 1e-6) {
      const isRepeatWave = em.nextEmitBeat > em.phaseOffset + 1e-4;
      if (!allowRepeatEmit && isRepeatWave) {
        continue;
      }
      em.nextEmitBeat += Math.max(0.25, em.beatInterval);
      em.pulse = 1;
      if (world.marbles.length < MAX_MARBLES) {
        world.marbles.push({
          id: world.nextMarbleId++,
          x: em.x,
          y: em.y,
          prevX: em.x,
          prevY: em.y,
          vx: em.vx,
          vy: em.vy,
          radius: MARBLE_RADIUS,
          age: 0,
          trail: [],
          cooldowns: {},
          splitHistory: {},
          squash: 0,
          squashAngle: 0,
          trackChannel: em.trackChannel,
          zPlane: em.zPlane ?? 0,
        });
      }
    }
  }

  // Run 2 micro-steps per 1/120s tick (240Hz continuous sub-stepping => zero tunneling)
  const SUB_STEPS = 2;
  const subDt = FIXED_DT / SUB_STEPS;
  const spawnedFromSplit: Marble[] = [];

  for (const m of world.marbles) {
    m.prevX = m.x;
    m.prevY = m.y;
    m.age += FIXED_DT;
    if (m.squash > 0) {
      m.squash = Math.max(0, m.squash - FIXED_DT * 6.5);
    }

    // Decay per-piece cooldowns without allocating Object.keys array every tick
    for (const key in m.cooldowns) {
      const rem = m.cooldowns[key] - FIXED_DT;
      if (rem <= 0) {
        delete m.cooldowns[key];
      } else {
        m.cooldowns[key] = rem;
      }
    }
  }

  const worldFxActive = Boolean(options?.worldPhysicsEnabled && options?.worldId);
  const worldMechanic =
    worldFxActive && options?.worldId ? getWorldMechanic(options.worldId) : null;
  const g = (world.gravity ?? GRAVITY) * (worldMechanic?.gravityScale ?? 1);
  const restScale = worldMechanic?.restitutionScale ?? 1;
  const dragScale = worldMechanic?.dragScale ?? 1;
  const pulseEnergy = options?.worldPulseEnergy ?? 0;

  for (let step = 0; step < SUB_STEPS; step++) {
    for (let mi = world.marbles.length - 1; mi >= 0; mi--) {
      const m = world.marbles[mi];
      m.vy += g * subDt;
      let bounceBoost = 0;
      if (worldFxActive && options?.worldId) {
        const ff = computeWorldFieldForce(
          options.worldId,
          m.x,
          m.y,
          m.vx,
          m.vy,
          world.beatClock,
          pulseEnergy,
          true
        );
        m.vx += ff.ax * subDt;
        m.vy += ff.ay * subDt;
        bounceBoost = ff.bounceBoost;
      }
      if (dragScale !== 1) {
        m.vx *= dragScale;
        m.vy *= dragScale;
      }
      clampSpeed(m);
      m.x += m.vx * subDt;
      m.y += m.vy * subDt;

      // 1. Circle-vs-Capsule collisions against musical bars (solid whenever 3D Z planes overlap)
      const mZ = m.zPlane ?? 0;
      const barHalfZ = 17.5;
      const coarsePad = m.radius + 10;
      for (let bi = 0; bi < world.bars.length; bi++) {
        const bar = world.bars[bi];
        if (m.cueTargetId && m.cueTargetId !== bar.id) continue;
        if (Math.abs(mZ - (bar.zPlane ?? 0)) > m.radius + barHalfZ) continue;
        const ax = bar.ax;
        const bx = bar.bx;
        if (m.x < (ax < bx ? ax : bx) - coarsePad || m.x > (ax > bx ? ax : bx) + coarsePad) continue;
        const ay = bar.ay;
        const by = bar.by;
        if (m.y < (ay < by ? ay : by) - coarsePad || m.y > (ay > by ? ay : by) + coarsePad) continue;
        const spec = MATERIALS[bar.material];
        const minDist = m.radius + spec.thickness * 0.5;

        const abx = bx - ax;
        const aby = by - ay;
        const len2 = abx * abx + aby * aby;
        let tSeg = 0;
        if (len2 > 1e-6) {
          tSeg = ((m.x - ax) * abx + (m.y - ay) * aby) / len2;
          if (tSeg < 0) tSeg = 0;
          else if (tSeg > 1) tSeg = 1;
        }
        const cx = ax + abx * tSeg;
        const cy = ay + aby * tSeg;
        const dx = m.x - cx;
        const dy = m.y - cy;
        const d2 = dx * dx + dy * dy;

        if (d2 < minDist * minDist) {
          const baseRest = bar.customRestitution ?? spec.restitution;
          const restitution =
            bar.customRestitution !== undefined
              ? baseRest
              : Math.min(1.18, baseRest * restScale);
          let nx = 0;
          let ny = -1;
          const d = Math.sqrt(d2);
          if (d > 1e-5) {
            nx = dx / d;
            ny = dy / d;
          } else {
            // Fallback normal perpendicular to bar
            const bdx = bar.bx - bar.ax;
            const bdy = bar.by - bar.ay;
            const bl = Math.hypot(bdx, bdy) || 1;
            nx = -bdy / bl;
            ny = bdx / bl;
          }

          // Push marble strictly out of capsule penetration
          const overlap = minDist - d;
          m.x += nx * overlap;
          m.y += ny * overlap;

          const vn = m.vx * nx + m.vy * ny;
          if (vn < 0) {
            const impactSpeed = -vn;
            m.vx -= (1 + restitution) * vn * nx;
            m.vy -= (1 + restitution) * vn * ny;
            if (bounceBoost > 0 && impactSpeed > 32) {
              m.vx += nx * bounceBoost;
              m.vy += ny * bounceBoost;
            }
            // Subtle tangental damping for natural feel
            m.vx *= 0.996;
            m.vy *= 0.996;
            clampSpeed(m);

            if (!m.cooldowns[bar.id] && impactSpeed > 32) {
              m.cooldowns[bar.id] = 0.035;
              m.squash = Math.min(1, impactSpeed / 460);
              m.squashAngle = Math.atan2(ny, nx);

              bar.hitNx = -nx;
              bar.hitNy = -ny;
              bar.flexVel = Math.min(260, 75 + impactSpeed * 0.36);
              if (!bar.silent) {
                bar.glow = 1;
              }

              const wasSilentCue = Boolean(m.silentCue);
              if (m.cueTargetId === bar.id) {
                m.cueTargetId = undefined;
                m.silentCue = false;
              }

              events.push({
                type: "bar_hit",
                barId: bar.id,
                material: bar.material,
                length: barLength(bar),
                x: cx,
                y: cy,
                speed: impactSpeed,
                silentCue: wasSilentCue || bar.silent,
                fixedMidi: bar.fixedMidi,
                instrumentOverride: bar.instrumentOverride,
                drumOverride: bar.drumOverride,
                noteLabel: bar.noteLabel,
              });
            }
          }
        }
      }

      // 2. Circle-vs-Circle collisions against Bumpers (solid whenever 3D Z planes overlap)
      for (const bumper of world.bumpers) {
        if (m.cueTargetId && m.cueTargetId !== bumper.id) continue;
        if (Math.abs(mZ - (bumper.zPlane ?? 0)) > m.radius + barHalfZ) continue;
        const minDist = m.radius + bumper.radius;
        const dx = m.x - bumper.x;
        const dy = m.y - bumper.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < minDist * minDist) {
          const d = Math.sqrt(d2) || 1;
          const nx = dx / d;
          const ny = dy / d;
          m.x = bumper.x + nx * minDist;
          m.y = bumper.y + ny * minDist;

          const vn = m.vx * nx + m.vy * ny;
          if (vn < 0) {
            const impactSpeed = -vn;
            if (bumper.customRestitution !== undefined) {
              m.vx -= (1 + bumper.customRestitution) * vn * nx;
              m.vy -= (1 + bumper.customRestitution) * vn * ny;
              m.vx *= 0.996;
              m.vy *= 0.996;
            } else {
              m.vx -= 2.12 * vn * nx;
              m.vy -= 2.12 * vn * ny;
              const sp = Math.hypot(m.vx, m.vy);
              if (sp < 420) {
                const boost = 420 / (sp || 1);
                m.vx *= boost;
                m.vy *= boost;
              }
            }
            clampSpeed(m);

            if (!m.cooldowns[bumper.id]) {
              m.cooldowns[bumper.id] = 0.045;
              bumper.pulse = 1;
              m.squash = 0.9;
              m.squashAngle = Math.atan2(ny, nx);
              const wasSilentCue = Boolean(m.silentCue);
              if (m.cueTargetId === bumper.id) {
                m.cueTargetId = undefined;
                m.silentCue = false;
              }
              events.push({
                type: "bumper_hit",
                bumperId: bumper.id,
                x: bumper.x,
                y: bumper.y,
                speed: impactSpeed,
                silentCue: wasSilentCue || bumper.silent,
              });
            }
          }
        }
      }

      // 2.5. Curved Dual-Support Rails (solid whenever 3D Z planes overlap; rolls smoothly ON TOP of both rails)
      for (const { rail, geom } of railGeoms) {
        if (Math.abs(mZ - (rail.zPlane ?? 0)) > m.radius + barHalfZ) continue;
        const res = resolveMarbleOnDualRail(
          m,
          rail,
          geom,
          subDt,
          m.activeRailId === rail.id
        );
        clampSpeed(m);
        if (res.hitPoint) {
          rail.hitFlash = 1;
          rail.hitX = res.hitPoint.x;
          rail.hitY = res.hitPoint.y;
        }
        if (res.onRail) {
          if (m.activeRailId !== rail.id) {
            m.activeRailId = rail.id;
            m.activeRailT = res.t;
            events.push({
              type: "rail_enter",
              railId: rail.id,
              x: m.x,
              y: m.y,
              t: res.t,
            });
          } else {
            m.activeRailT = res.t;
          }
          rail.activeGlow = 1;
          rail.pulseT = res.t;
        } else if (m.activeRailId === rail.id) {
          m.activeRailId = undefined;
          m.activeRailT = undefined;
          rail.exitPulse = 1;
          rail.exitX = m.x;
          rail.exitY = m.y;
          events.push({
            type: "rail_exit",
            railId: rail.id,
            x: m.x,
            y: m.y,
            vx: m.vx,
            vy: m.vy,
          });
        }
      }

      // 3. Prism Splitter sensor (splits 1 marble into ±26° symmetric twin streams)
      for (const splitter of world.splitters) {
        if (m.splitHistory[splitter.id]) continue;
        const triggerR = splitter.radius + m.radius * 0.5;
        if (distSq(m.x, m.y, splitter.x, splitter.y) <= triggerR * triggerR) {
          splitter.pulse = 1;
          const baseSpeed = Math.max(240, Math.hypot(m.vx, m.vy) * 0.96);
          const angle = Math.atan2(m.vy, m.vx);
          const spread = (26 * Math.PI) / 180;

          // Update original marble to left branch and spawn right branch
          m.splitHistory[splitter.id] = true;
          const childHistory = { ...m.splitHistory };

          m.x = splitter.x;
          m.y = splitter.y;
          m.vx = Math.cos(angle - spread) * baseSpeed;
          m.vy = Math.sin(angle - spread) * baseSpeed;

          if (world.marbles.length + spawnedFromSplit.length < MAX_MARBLES) {
            spawnedFromSplit.push({
              id: world.nextMarbleId++,
              x: splitter.x,
              y: splitter.y,
              prevX: splitter.x,
              prevY: splitter.y,
              vx: Math.cos(angle + spread) * baseSpeed,
              vy: Math.sin(angle + spread) * baseSpeed,
              radius: m.radius,
              age: m.age,
              trail: [],
              cooldowns: { ...m.cooldowns },
              splitHistory: childHistory,
              squash: 0.4,
              squashAngle: angle + spread,
              zPlane: mZ,
            });
          }

          events.push({
            type: "splitter_hit",
            splitterId: splitter.id,
            x: splitter.x,
            y: splitter.y,
          });
        }
      }

      // 4. Resonance Ring sensor
      world.rings.forEach((ring, ringIndex) => {
        const hitR = ring.radius + m.radius * 0.4;
        if (distSq(m.x, m.y, ring.x, ring.y) <= hitR * hitR) {
          const shouldEmit = ring.charge < 0.82;
          ring.charge = 1;
          if (shouldEmit) {
            ring.pulse = 1;
            events.push({
              type: "ring_hit",
              ringId: ring.id,
              x: ring.x,
              y: ring.y,
              ringIndex,
            });
          }
        }
      });
    }

    // 5. Solid elastic Marble-vs-Marble collisions (marbles can never pass through each other)
    const mCount = world.marbles.length;
    if (mCount >= 2) {
      for (let i = 0; i < mCount; i++) {
        const a = world.marbles[i];
        for (let j = i + 1; j < mCount; j++) {
          const b = world.marbles[j];
          // Allow freshly prism-split siblings ~60ms to separate cleanly
          if (
            a.trackChannel === b.trackChannel &&
            Math.abs(a.age - b.age) < 0.02 &&
            a.age < 0.06
          ) {
            continue;
          }
          // Objects on separate 3D depth planes pass cleanly in front of / behind each other in 3D space
          if (Math.abs((a.zPlane ?? 0) - (b.zPlane ?? 0)) > a.radius + b.radius) {
            continue;
          }
          const minDist = a.radius + b.radius;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < minDist * minDist) {
            const d = Math.sqrt(d2);
            const nx = d > 1e-5 ? dx / d : 1;
            const ny = d > 1e-5 ? dy / d : 0;
            const overlap = (minDist - d) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const e = 0.92;
              const impulse = -(1 + e) * vn * 0.5;
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
              b.vx += impulse * nx;
              b.vy += impulse * ny;
              clampSpeed(a);
              clampSpeed(b);
            }
          }
        }
      }
    }
  }

  if (spawnedFromSplit.length > 0) {
    world.marbles.push(...spawnedFromSplit);
  }

  // Record smooth trail points and prune off-stage marbles (with per-channel bottom cutoff
  // so earlier-ending lanes despawn cleanly instead of free-falling far beneath sibling marbles)
  const maxBarY = world.bars.reduce(
    (mx, b) => Math.max(mx, b.ay, b.by),
    STAGE_H
  );
  const cullBottomY = Math.max(STAGE_H + 120, maxBarY + 240);
  let channelMaxY: Map<string, number> | null = null;
  if (world.marbles.length > 0 && world.bars.length > 0) {
    channelMaxY = new Map<string, number>();
    for (const b of world.bars) {
      if (!b.trackChannel) continue;
      const by = Math.max(b.ay, b.by);
      const prev = channelMaxY.get(b.trackChannel);
      if (prev === undefined || by > prev) channelMaxY.set(b.trackChannel, by);
    }
    for (const r of rails) {
      if (!r.trackChannel) continue;
      const prev = channelMaxY.get(r.trackChannel);
      if (prev === undefined || r.y > prev) channelMaxY.set(r.trackChannel, r.y);
    }
  }

  for (let i = world.marbles.length - 1; i >= 0; i--) {
    const m = world.marbles[i];
    const chMax = m.trackChannel && channelMaxY ? channelMaxY.get(m.trackChannel) : undefined;
    const localCullY = chMax !== undefined ? Math.min(cullBottomY, chMax + 185) : cullBottomY;
    if (
      m.y > localCullY ||
      m.x < -550 ||
      m.x > STAGE_W + 550 ||
      m.y < -220
    ) {
      world.marbles.splice(i, 1);
      continue;
    }

    const last = m.trail[m.trail.length - 1];
    if (!last || distSq(m.x, m.y, last.x, last.y) > 14) {
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 26) {
        m.trail.shift();
      }
    }
  }

  // Decay ring charge & check harmonic win state
  for (const ring of world.rings) {
    if (ring.charge > 0) {
      ring.charge = Math.max(0, ring.charge - FIXED_DT / RING_CHARGE_DECAY_SEC);
    }
  }

  if (world.rings.length > 0 && !world.levelSolved) {
    const allActive = world.rings.every((r) => r.charge > 0.05);
    if (allActive) {
      world.allChargedTimer += FIXED_DT;
      if (world.allChargedTimer >= RING_WIN_HOLD_SEC) {
        world.levelSolved = true;
        events.push({ type: "level_win" });
      }
    } else {
      world.allChargedTimer = Math.max(0, world.allChargedTimer - FIXED_DT * 2);
    }
  }

  return events;
}

export interface GhostBranch {
  points: Vec2[];
}

export function simulateGhostPath(
  world: WorldState,
  steps = 185,
  options?: StepFixedOptions
): GhostBranch[] {
  const branches: GhostBranch[] = [];
  const worldFxActive = Boolean(options?.worldPhysicsEnabled && options?.worldId);
  const worldMechanic =
    worldFxActive && options?.worldId ? getWorldMechanic(options.worldId) : null;
  const gGhost = (world.gravity ?? GRAVITY) * (worldMechanic?.gravityScale ?? 1);
  const restScale = worldMechanic?.restitutionScale ?? 1;

  for (const em of world.emitters) {
    type SimOrb = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      points: Vec2[];
      bounces: number;
      splitHistory: Record<string, boolean>;
    };

    const queue: SimOrb[] = [
      {
        x: em.x,
        y: em.y,
        vx: em.vx,
        vy: em.vy,
        points: [{ x: em.x, y: em.y }],
        bounces: 0,
        splitHistory: {},
      },
    ];

    const ghostRails = (world.rails ?? []).map((r) => ({
      rail: r,
      geom: buildRailGeometry(r),
    }));

    let iterations = 0;
    while (queue.length > 0 && iterations < 6) {
      iterations++;
      const orb = queue.shift()!;
      for (let t = 0; t < steps; t++) {
        orb.vy += gGhost * FIXED_DT;
        let bounceBoost = 0;
        if (worldFxActive && options?.worldId) {
          const ff = computeWorldFieldForce(
            options.worldId,
            orb.x,
            orb.y,
            orb.vx,
            orb.vy,
            t * FIXED_DT * (world.bpm / 60),
            0,
            true
          );
          orb.vx += ff.ax * FIXED_DT;
          orb.vy += ff.ay * FIXED_DT;
          bounceBoost = ff.bounceBoost;
        }
        const sp = Math.hypot(orb.vx, orb.vy);
        if (sp > MAX_SPEED) {
          orb.vx *= MAX_SPEED / sp;
          orb.vy *= MAX_SPEED / sp;
        }
        orb.x += orb.vx * FIXED_DT;
        orb.y += orb.vy * FIXED_DT;

        for (const bar of world.bars) {
          const spec = MATERIALS[bar.material];
          const rest =
            bar.customRestitution !== undefined
              ? bar.customRestitution
              : Math.min(1.18, spec.restitution * restScale);
          const minDist = MARBLE_RADIUS + spec.thickness * 0.5;
          const { cx, cy } = closestPointOnSegment(
            orb.x,
            orb.y,
            bar.ax,
            bar.ay,
            bar.bx,
            bar.by
          );
          const dx = orb.x - cx;
          const dy = orb.y - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < minDist * minDist) {
            const d = Math.sqrt(d2) || 1;
            const nx = dx / d;
            const ny = dy / d;
            orb.x += nx * (minDist - d);
            orb.y += ny * (minDist - d);
            const vn = orb.vx * nx + orb.vy * ny;
            if (vn < 0) {
              orb.vx -= (1 + rest) * vn * nx;
              orb.vy -= (1 + rest) * vn * ny;
              if (bounceBoost > 0 && -vn > 32) {
                orb.vx += nx * bounceBoost;
                orb.vy += ny * bounceBoost;
              }
              orb.bounces++;
              orb.points.push({ x: orb.x, y: orb.y });
            }
          }
        }

        for (const bumper of world.bumpers) {
          const minDist = MARBLE_RADIUS + bumper.radius;
          const dx = orb.x - bumper.x;
          const dy = orb.y - bumper.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < minDist * minDist) {
            const d = Math.sqrt(d2) || 1;
            const nx = dx / d;
            const ny = dy / d;
            orb.x = bumper.x + nx * minDist;
            orb.y = bumper.y + ny * minDist;
            const vn = orb.vx * nx + orb.vy * ny;
            if (vn < 0) {
              if (bumper.customRestitution !== undefined) {
                orb.vx -= (1 + bumper.customRestitution) * vn * nx;
                orb.vy -= (1 + bumper.customRestitution) * vn * ny;
                orb.vx *= 0.996;
                orb.vy *= 0.996;
              } else {
                orb.vx -= 2.12 * vn * nx;
                orb.vy -= 2.12 * vn * ny;
                const curr = Math.hypot(orb.vx, orb.vy);
                if (curr < 420) {
                  const boost = 420 / (curr || 1);
                  orb.vx *= boost;
                  orb.vy *= boost;
                }
              }
              orb.bounces++;
            }
          }
        }

        for (const { rail, geom } of ghostRails) {
          resolveMarbleOnDualRail(
            {
              get x() {
                return orb.x;
              },
              set x(v) {
                orb.x = v;
              },
              get y() {
                return orb.y;
              },
              set y(v) {
                orb.y = v;
              },
              get vx() {
                return orb.vx;
              },
              set vx(v) {
                orb.vx = v;
              },
              get vy() {
                return orb.vy;
              },
              set vy(v) {
                orb.vy = v;
              },
              radius: MARBLE_RADIUS,
            },
            rail,
            geom,
            FIXED_DT
          );
        }

        for (const splitter of world.splitters) {
          if (orb.splitHistory[splitter.id]) continue;
          const triggerR = splitter.radius + MARBLE_RADIUS * 0.5;
          if (distSq(orb.x, orb.y, splitter.x, splitter.y) <= triggerR * triggerR) {
            orb.splitHistory[splitter.id] = true;
            const baseSpeed = Math.max(240, Math.hypot(orb.vx, orb.vy) * 0.96);
            const angle = Math.atan2(orb.vy, orb.vx);
            const spread = (26 * Math.PI) / 180;
            orb.x = splitter.x;
            orb.y = splitter.y;
            orb.vx = Math.cos(angle - spread) * baseSpeed;
            orb.vy = Math.sin(angle - spread) * baseSpeed;
            orb.points.push({ x: splitter.x, y: splitter.y });

            if (queue.length < 4) {
              queue.push({
                x: splitter.x,
                y: splitter.y,
                vx: Math.cos(angle + spread) * baseSpeed,
                vy: Math.sin(angle + spread) * baseSpeed,
                points: [{ x: splitter.x, y: splitter.y }],
                bounces: orb.bounces,
                splitHistory: { ...orb.splitHistory },
              });
            }
          }
        }

        if (t % 3 === 0) {
          orb.points.push({ x: orb.x, y: orb.y });
        }
        if (
          orb.y > STAGE_H + 20 ||
          orb.x < -30 ||
          orb.x > STAGE_W + 30 ||
          orb.bounces >= 5
        ) {
          break;
        }
      }
      branches.push({ points: orb.points });
    }
  }

  return branches;
}
