import test from "node:test";
import assert from "node:assert/strict";
import { SANDBOX_PRESETS } from "../src/data/presets.ts";
import { FIXED_DT, stepFixed } from "../src/engine/physics.ts";
import { createWorldFromPreset } from "../src/engine/worldFactory.ts";
import { BACKGROUND_THEMES, isValidBackgroundThemeId } from "../src/theme/backgroundThemes.ts";
import {
  computeWorldFieldForce,
  createWorldReactiveState,
  decayWorldReactiveState,
  getWorldMechanic,
  planWorldMusicalAccents,
  recordWorldReactiveHit,
} from "../src/theme/worldMechanics.ts";

const NEW_SIGNATURE_WORLD_IDS = [
  "neon_afterglow",
  "clockwork_garden",
  "floating_kyoto",
  "kaleidoscope",
  "last_orbit",
  "candy_dimension",
] as const;

test("all 6 new worlds are registered and valid alongside the 16 original worlds", () => {
  assert.ok(BACKGROUND_THEMES.length >= 22, `Expected >= 22 worlds, got ${BACKGROUND_THEMES.length}`);
  for (const id of NEW_SIGNATURE_WORLD_IDS) {
    assert.equal(isValidBackgroundThemeId(id), true, `Missing world theme id: ${id}`);
    const mech = getWorldMechanic(id);
    assert.equal(mech.isSignature, true, `${id} must be marked as a signature interactive world`);
    assert.ok(mech.badgeEn.length > 0 && mech.badgeVi.length > 0);
    assert.ok(mech.envInteractionEn.length > 0 && mech.musicalIdentityEn.length > 0);
  }
});

test("every new world produces distinct, bounded, NaN-free environmental forces", () => {
  const seenSignatures = new Set<string>();

  for (const id of NEW_SIGNATURE_WORLD_IDS) {
    // When disabled (e.g., strict puzzle mode), force must be strictly zero
    const off = computeWorldFieldForce(id, 420, 480, 140, 220, 1.25, 0.8, false);
    assert.equal(off.ax, 0);
    assert.equal(off.ay, 0);
    assert.equal(off.bounceBoost, 0);

    // When enabled, every world must exert a unique finite force or bounce response
    const f = computeWorldFieldForce(id, 420, 480, 140, 220, 1.25, 0.8, true);
    assert.equal(Number.isFinite(f.ax), true, `${id} ax must be finite`);
    assert.equal(Number.isFinite(f.ay), true, `${id} ay must be finite`);
    assert.equal(Number.isFinite(f.bounceBoost), true, `${id} bounceBoost must be finite`);
    assert.ok(Math.abs(f.ax) < 400 && Math.abs(f.ay) < 400, `${id} field force should stay bounded`);

    const mech = getWorldMechanic(id);
    const sig = `${Math.round(f.ax)}:${Math.round(f.ay)}:${f.bounceBoost}:${mech.gravityScale}:${mech.restitutionScale}`;
    seenSignatures.add(sig);
  }

  assert.equal(
    seenSignatures.size,
    NEW_SIGNATURE_WORLD_IDS.length,
    "Each of the 6 new worlds must have a distinct physical behavior signature"
  );
});

test("every new world plans unique musical accents using valid voices and finite frequencies", () => {
  const voicesByWorld = new Map<string, string>();
  for (const id of NEW_SIGNATURE_WORLD_IDS) {
    const accents = planWorldMusicalAccents(id, "marimba", 440, 0.75, "c_pentatonic", 3);
    assert.ok(accents.length >= 1, `${id} must generate at least one musical accent`);
    for (const acc of accents) {
      assert.ok(Number.isFinite(acc.freq) && acc.freq > 30 && acc.freq <= 4000);
      assert.ok(acc.velocity > 0 && acc.velocity <= 1);
      assert.ok(acc.duration > 0);
      assert.ok(acc.delaySec >= 0);
    }
    voicesByWorld.set(id, accents.map((a) => a.voice).join("+"));
  }
  const uniqueVoiceSets = new Set(voicesByWorld.values());
  assert.equal(
    uniqueVoiceSets.size,
    NEW_SIGNATURE_WORLD_IDS.length,
    "Each of the 6 new worlds must have a unique musical voice palette"
  );
});

test("reactive state records impacts and smoothly decays with clamped dt", () => {
  const state = createWorldReactiveState();
  recordWorldReactiveHit(state, 612, 284, 0.72, 0.9);
  assert.equal(state.hitSerial, 1);
  assert.equal(state.lastHitX, 612);
  assert.equal(state.lastHitY, 284);
  assert.ok(state.energy >= 0.89);

  // dt is clamped to 0.1s per tick for tab-switch safety
  decayWorldReactiveState(state, 0.05);
  assert.ok(state.energy > 0 && state.energy < 0.89);
  assert.ok(Math.abs(state.sinceLastHitSec - 0.05) < 1e-6);
});

test("stepFixed simulation with world physics FX stays stable and diverges across worlds", () => {
  const endpoints = new Set<string>();
  const preset = SANDBOX_PRESETS[0];

  for (const id of NEW_SIGNATURE_WORLD_IDS) {
    const w = createWorldFromPreset(preset);
    let hits = 0;
    const steps = Math.round(2.4 / FIXED_DT);
    for (let i = 0; i < steps; i++) {
      const evs = stepFixed(w, true, {
        worldId: id,
        worldPhysicsEnabled: true,
        worldPulseEnergy: 0.5,
      });
      for (const e of evs) {
        if (e.type === "bar_hit") hits++;
      }
    }
    assert.ok(hits > 0, `${id} should produce bar collisions during 2.4s simulation`);
    for (const m of w.marbles) {
      assert.equal(Number.isFinite(m.x) && Number.isFinite(m.y), true, `${id} marble coords finite`);
    }
    const lead = w.marbles[0];
    if (lead) {
      endpoints.add(`${Math.round(lead.x / 4)}:${Math.round(lead.y / 4)}`);
    }
  }
  assert.ok(endpoints.size >= 4, "Worlds should visibly alter marble trajectories when World FX is enabled");
});
