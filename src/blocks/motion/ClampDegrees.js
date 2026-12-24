(function register.Block.motion() {
  'use strict';
  // Your blocks function
  const blockMetadata [{
    category: 'Motion',
    name: 'ClampDegrees'
  }]

  function clampDegrees(sprite, minDeg = -180, maxDeg = 180, options = {}) {
    const EPSILON = 1e-6;
    const round6 = (n) => Math.round(n * 1e6) / 1e6;

    const wrap180 = (deg) => {
      const w = ((((Number(deg) || 0) + 180) % 360) + 360) % 360 - 180;
      return Math.abs(w + 180) < EPSILON ? 180 : w;
    };

    const shortestDelta = (from, to) => {
      const diff = ((((to - from) + 180) % 360) + 360) % 360 - 180;
      return Math.abs(diff + 180) < EPSILON ? 180 : diff;
    };

    const inClockwiseArc = (angle, start, end, rawSpan) => {
      if (rawSpan >= 360 - EPSILON) return true;
      const span = (((end - start) % 360) + 360) % 360;
      const offset = (((angle - start) % 360) + 360) % 360;
      return offset <= span + EPSILON;
    };

    const rawDir = Number(sprite.direction ?? 90);
    const current = wrap180(rawDir);
    const min = wrap180(minDeg);
    const max = wrap180(maxDeg);
    const rawSpan = Number(maxDeg) - Number(minDeg);

    const deadzone = Math.max(0, Number(options.deadzone) || 0);
    const snapStep = Math.max(0, Number(options.snapStep) || 0);
    const restitution = Math.max(0, Math.min(1, Number(options.restitution) || 0));
    const stiffness = Math.max(0, Number(options.stiffness) || 0);
    const damping = Math.max(0, Number(options.damping) || 0);
    const mass = Math.max(EPSILON, Number(options.mass) || 1);
    const dt = Math.max(0, Math.min(1, Number(options.dt) || 1 / 60));
    const maxOmega = Math.max(0, Number(options.maxOmega) || Infinity);
    const forbiddenSectors = Array.isArray(options.forbiddenSectors) ? options.forbiddenSectors : [];

    let omega = Number(sprite.angularVelocity) || 0;
    let target = current;
    let clampState = 'unclamped';
    let boundaryHit = null;

    // 1. Primary clockwise sector clamp [min, max]
    if (!inClockwiseArc(current, min, max, rawSpan)) {
      const distToMin = Math.abs(shortestDelta(current, min));
      const distToMax = Math.abs(shortestDelta(current, max));

      if (Math.min(distToMin, distToMax) > deadzone) {
        if (distToMin <= distToMax) {
          target = min;
          boundaryHit = 'min';
        } else {
          target = max;
          boundaryHit = 'max';
        }
        clampState = 'sector-clamped';
      }
    }

    // 2. Multi-sector exclusion zones ([excludeMin, excludeMax])
    for (let i = 0; i < forbiddenSectors.length; i++) {
      const [exMinRaw, exMaxRaw] = forbiddenSectors[i];
      const exMin = wrap180(exMinRaw);
      const exMax = wrap180(exMaxRaw);
      const exSpan = Number(exMaxRaw) - Number(exMinRaw);

      if (inClockwiseArc(target, exMin, exMax, exSpan)) {
        const dMin = Math.abs(shortestDelta(target, exMin));
        const dMax = Math.abs(shortestDelta(target, exMax));
        target = dMin <= dMax ? exMin : exMax;
        clampState = 'exclusion-clamped';
        boundaryHit = `exclusion-${i}`;
      }
    }

    // 3. Grid / step quantization
    if (snapStep > 0) {
      target = wrap180(Math.round(target / snapStep) * snapStep);
    }

    // 4. Spring-damper angular integration or direct snap
    let nextDir = target;
    if (stiffness > 0) {
      const displacement = shortestDelta(current, target);
      const springTorque = stiffness * displacement;
      const damperTorque = -damping * omega;
      const alpha = (springTorque + damperTorque) / mass;

      omega = Math.max(-maxOmega, Math.min(maxOmega, omega + alpha * dt));
      nextDir = wrap180(current + omega * dt);
    } else if (boundaryHit && restitution > 0 && omega !== 0) {
      omega = Math.max(-maxOmega, Math.min(maxOmega, -omega * restitution));
      nextDir = wrap180(target + omega * dt);
    } else {
      omega = shortestDelta(current, target) / dt;
    }

    // 5. Scratch rotationStyle enforcement
    if (sprite.rotationStyle === "don't rotate") {
      nextDir = 90;
      omega = 0;
    } else if (sprite.rotationStyle === 'left-right') {
      nextDir = nextDir < 0 ? -90 : 90;
      omega = 0;
    }

    const finalDir = round6(wrap180(nextDir));
    const delta = round6(shortestDelta(current, finalDir));
    const radians = ((90 - finalDir) * Math.PI) / 180;
    const halfRad = radians * 0.5;
    const cos = round6(Math.cos(radians));
    const sin = round6(Math.sin(radians));

    sprite.direction = finalDir;
    sprite.angularVelocity = round6(omega);

    return {
      direction: finalDir,
      delta,
      angularVelocity: sprite.angularVelocity,
      state: clampState,
      boundaryHit,
      radians: round6(radians),
      unitVector: { x: cos, y: sin },
      rotationMatrix2D: [
        [cos, -sin],
        [sin, cos]
      ],
      quaternionZ: {
        x: 0,
        y: 0,
        z: round6(Math.sin(halfRad)),
        w: round6(Math.cos(halfRad))
      }
    };
  }
})();
