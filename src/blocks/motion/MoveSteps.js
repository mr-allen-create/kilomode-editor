(function register.Block.motion() {
  'use strict';
  // Your blocks function
  const blockMetadata [{
    category: 'Motion',
    name: 'MoveSteps'
  }]

  function moveSteps(sprite, steps, stageBounds = { width: 480, height: 360 }) {
    const rawSteps = Number(steps) || 0;
    const normalizedDir = (((sprite.direction ?? 90) + 180) % 360 + 360) % 360 - 180;
    const radians = ((90 - normalizedDir) * Math.PI) / 180;

    const dx = Math.round(Math.cos(radians) * rawSteps * 1e6) / 1e6;
    const dy = Math.round(Math.sin(radians) * rawSteps * 1e6) / 1e6;

    const halfW = (stageBounds.width / 2) + (sprite.width ? sprite.width / 2 : 0);
    const halfH = (stageBounds.height / 2) + (sprite.height ? sprite.height / 2 : 0);

    const nextX = Math.max(-halfW, Math.min(halfW, (sprite.x || 0) + dx));
    const nextY = Math.max(-halfH, Math.min(halfH, (sprite.y || 0) + dy));

    sprite.x = nextX;
    sprite.y = nextY;

    return { x: nextX, y: nextY, dx, dy };
  }
})();
