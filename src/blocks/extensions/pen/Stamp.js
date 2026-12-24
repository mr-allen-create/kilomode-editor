(function register.Block.pen() {
  'use strict';
  // Your blocks function
  const blockMetadata [{
    category: 'Pen',
    name: 'Stamp'
  }]

  function stamp(sprite, penLayer) {
    if (!sprite || !penLayer || !sprite.costume || !sprite.costume.pixels) {
      return { stamped: false, pixelsWritten: 0 };
    }

    const stageW = penLayer.width || 480;
    const stageH = penLayer.height || 360;
    const targetBuf = penLayer.buffer;

    const costume = sprite.costume;
    const srcW = costume.width;
    const srcH = costume.height;
    const srcBuf = costume.pixels;
    const pivotX = costume.rotationCenterX ?? srcW / 2;
    const pivotY = costume.rotationCenterY ?? srcH / 2;

    const scale = Math.max(0.01, (Number(sprite.size ?? 100)) / 100);
    const ghostAlpha = Math.max(0, Math.min(1, 1 - ((Number(sprite.effects?.ghost) || 0) / 100)));
    if (ghostAlpha <= 0) return { stamped: false, pixelsWritten: 0 };

    let dir = Number(sprite.direction ?? 90);
    let flipX = 1;
    if (sprite.rotationStyle === "don't rotate") {
      dir = 90;
    } else if (sprite.rotationStyle === 'left-right') {
      flipX = dir < 0 ? -1 : 1;
      dir = 90;
    }

    const rad = ((dir - 90) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // Scratch center-origin (0,0) -> buffer top-left origin
    const dstCenterX = (Number(sprite.x) || 0) + stageW / 2;
    const dstCenterY = stageH / 2 - (Number(sprite.y) || 0);

    // Compute transformed axis-aligned bounding box on stage
    const corners = [
      [-pivotX, -pivotY],
      [srcW - pivotX, -pivotY],
      [srcW - pivotX, srcH - pivotY],
      [-pivotX, srcH - pivotY]
    ].map(([lx, ly]) => {
      const sx = lx * scale * flipX;
      const sy = ly * scale;
      return [
        dstCenterX + (sx * cos - sy * sin),
        dstCenterY + (sx * sin + sy * cos)
      ];
    });

    const minX = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[0]))));
    const maxX = Math.min(stageW - 1, Math.ceil(Math.max(...corners.map((c) => c[0]))));
    const minY = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[1]))));
    const maxY = Math.min(stageH - 1, Math.ceil(Math.max(...corners.map((c) => c[1]))));

    const brightnessShift = ((Number(sprite.effects?.brightness) || 0) / 100) * 255;
    let pixelsWritten = 0;

    // Inverse-map destination stage pixels back to source costume texels
    for (let dy = minY; dy <= maxY; dy++) {
      for (let dx = minX; dx <= maxX; dx++) {
        const relX = dx - dstCenterX;
        const relY = dy - dstCenterY;

        const unrotX = relX * cos + relY * sin;
        const unrotY = -relX * sin + relY * cos;

        const srcX = Math.floor(unrotX / (scale * flipX) + pivotX);
        const srcY = Math.floor(unrotY / scale + pivotY);

        if (srcX < 0 || srcX >= srcW || srcY < 0 || srcY >= srcH) continue;

        const sIdx = (srcY * srcW + srcX) * 4;
        const srcA = (srcBuf[sIdx + 3] / 255) * ghostAlpha;
        if (srcA <= 0) continue;

        const dIdx = (dy * stageW + dx) * 4;
        const dstA = targetBuf[dIdx + 3] / 255;
        const outA = srcA + dstA * (1 - srcA);
        if (outA <= 0) continue;

        const sR = Math.max(0, Math.min(255, srcBuf[sIdx] + brightnessShift));
        const sG = Math.max(0, Math.min(255, srcBuf[sIdx + 1] + brightnessShift));
        const sB = Math.max(0, Math.min(255, srcBuf[sIdx + 2] + brightnessShift));

        targetBuf[dIdx] = Math.round((sR * srcA + targetBuf[dIdx] * dstA * (1 - srcA)) / outA);
        targetBuf[dIdx + 1] = Math.round((sG * srcA + targetBuf[dIdx + 1] * dstA * (1 - srcA)) / outA);
        targetBuf[dIdx + 2] = Math.round((sB * srcA + targetBuf[dIdx + 2] * dstA * (1 - srcA)) / outA);
        targetBuf[dIdx + 3] = Math.round(outA * 255);

        pixelsWritten++;
      }
    }

    return {
      stamped: pixelsWritten > 0,
      pixelsWritten,
      bounds: { minX, minY, maxX, maxY }
    };
  }
})();
