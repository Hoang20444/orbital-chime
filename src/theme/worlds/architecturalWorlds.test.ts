import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BACKGROUND_THEMES } from "../backgroundThemes.ts";
import { buildDioramaForWorld } from "./worldDioramas3d.ts";

function hexLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test("all 24 worlds preserve authentic natural day, twilight, and night luminance tiers without harsh glare", () => {
  assert.equal(BACKGROUND_THEMES.length, 24);
  let brightCount = 0;
  let mediumCount = 0;
  let darkCount = 0;

  for (const theme of BACKGROUND_THEMES) {
    const lum = theme.readability.luminance;
    const avgLuma =
      theme.gradient.stops.reduce((acc, s) => acc + hexLuminance(s.color), 0) /
      theme.gradient.stops.length;

    if (lum === "bright") {
      brightCount++;
      assert.ok(
        avgLuma >= 0.62 && avgLuma <= 0.90,
        `${theme.id} bright pastel world avg luminance ${avgLuma.toFixed(2)} should sit in calm pastel band [0.62, 0.90]`
      );
      for (const stop of theme.gradient.stops) {
        const luma = hexLuminance(stop.color);
        assert.ok(
          luma <= 0.95,
          `${theme.id} bright stop ${stop.color} luminance ${luma.toFixed(2)} should avoid glaring pure white`
        );
      }
    } else if (lum === "medium") {
      mediumCount++;
      assert.ok(
        avgLuma >= 0.18 && avgLuma <= 0.66,
        `${theme.id} twilight/afternoon world avg luminance ${avgLuma.toFixed(2)} should sit in mid-tone band [0.18, 0.66]`
      );
    } else {
      darkCount++;
      for (const stop of theme.gradient.stops) {
        const luma = hexLuminance(stop.color);
        assert.ok(
          luma <= 0.44,
          `${theme.id} dark world stop ${stop.color} luminance ${luma.toFixed(2)} exceeds muted editorial ceiling 0.44`
        );
      }
    }
  }

  assert.equal(brightCount, 7, "Expected 7 soft pastel / gallery daylight worlds");
  assert.equal(mediumCount, 6, "Expected 6 balanced twilight/studio worlds");
  assert.equal(darkCount, 11, "Expected 11 rich nocturne/deep worlds");
});

test("all 22 worlds construct, update, fade opacity, and dispose cleanly in both Focus and Scenic modes", () => {
  for (const theme of BACKGROUND_THEMES) {
    for (const mode of ["focus", "scenic"] as const) {
      const diorama = buildDioramaForWorld(theme.id, "high", mode);
      assert.equal(diorama.id, theme.id);
      assert.ok(diorama.group instanceof THREE.Group);
      assert.ok(diorama.backdropMaterial instanceof THREE.ShaderMaterial);

      // Update & opacity transitions must never throw
      diorama.setOpacity(0.5);
      diorama.update(1 / 60, 1.25, 0, 0, 0.35);
      diorama.setOpacity(1.0);

      // Verify every architectural mesh is recessed cleanly behind the z=0 playfield
      diorama.group.updateMatrixWorld(true);
      let meshCount = 0;
      const instMat = new THREE.Matrix4();
      const instPos = new THREE.Vector3();
      const box = new THREE.Box3();
      diorama.group.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          meshCount++;
          for (let i = 0; i < obj.count; i++) {
            obj.getMatrixAt(i, instMat);
            instPos.setFromMatrixPosition(instMat).applyMatrix4(obj.matrixWorld);
            assert.ok(
              instPos.z <= -180,
              `${theme.id} (${mode}) instanced element #${i} at z=${instPos.z.toFixed(1)} must remain recessed behind z<=-180`
            );
          }
        } else if (obj instanceof THREE.Mesh) {
          meshCount++;
          box.setFromObject(obj);
          assert.ok(
            box.max.z <= -160,
            `${theme.id} (${mode}) mesh nearest vertex at z=${box.max.z.toFixed(1)} must remain recessed behind z<=-160`
          );
        }
        if (obj instanceof THREE.Mesh) {
          // Background PBR materials should stay calibrated matte/brushed (no harsh mirror glare)
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              assert.ok(
                m.roughness >= 0.35,
                `${theme.id} background material roughness ${m.roughness} too glossy`
              );
            }
          }
        }
      });

      assert.ok(meshCount >= 2, `${theme.id} should contain recessed architectural/atmospheric meshes`);
      diorama.dispose();
    }
  }
});
