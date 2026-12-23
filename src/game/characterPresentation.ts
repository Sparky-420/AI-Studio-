import type { CourtyardPose } from './courtyardAmbience';
import { PAWN_FINISH_PALETTES } from './themes';
import type { PawnFinishId, PlayerColor } from './types';

/**
 * Pure presentation layer for Lecumberri prisoners in the open central courtyard
 * and optional corrupt policemen on the outer circuit.
 * Zero interior jail bars or cages; separated from rulesEngine/boardGeometry for Godot 4.8.
 */

export function getPrisonerFacingDirection(seatIndex: 0 | 1 | 2 | 3): 1 | -1 {
  return seatIndex === 0 || seatIndex === 3 ? 1 : -1;
}

export function drawInmatePawn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  liftZ: number,
  color: PlayerColor,
  scale: number,
  highlighted: boolean,
  selected: boolean,
  isTower: boolean,
  facingDir: 1 | -1,
  time: number,
  ambientPose?: CourtyardPose,
  stridePhase = 0,
  pawnFinish: PawnFinishId = 'classic',
  accentHex = '#38BDF8'
) {
  const pal = PAWN_FINISH_PALETTES[pawnFinish][color];
  ctx.save();
  const walk = ambientPose === 'walk';
  const crouch = ambientPose === 'rest';
  const swing = walk ? Math.sin(stridePhase) : ambientPose === 'converse' ? Math.sin(time * 2.4 + x) * 0.22 : 0;
  const breath = ambientPose === 'stand' || ambientPose === 'converse'
    ? Math.sin(time * 2.2 + x * 0.03) * 0.45 * scale : 0;
  const groundY = y - liftZ - Math.abs(Math.sin(stridePhase)) * (walk ? 1.1 * scale : 0);
  const top = groundY - (crouch ? 24 : 34) * scale;

  // Grounding, team marker and selection feedback remain tied to the logical tile.
  ctx.fillStyle = 'rgba(0,0,0,.48)';
  ctx.beginPath(); ctx.ellipse(x, y - liftZ + 2, 10 * scale, 4.5 * scale, 0, 0, Math.PI * 2); ctx.fill();
  if (isTower) {
    ctx.strokeStyle = pal.hex; ctx.lineWidth = 1.6 * scale;
    ctx.beginPath(); ctx.ellipse(x, groundY + 1, 12 * scale, 5.8 * scale, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (highlighted || selected) {
    ctx.globalAlpha = selected ? 1 : 0.55 + 0.45 * Math.sin(time * 7);
    ctx.strokeStyle = selected ? '#F8FAFC' : accentHex; ctx.lineWidth = selected ? 2.3 : 1.7;
    ctx.beginPath(); ctx.ellipse(x, groundY + 1, 13.2 * scale, 7 * scale, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Human legs and worn dark boots; gait is driven by the existing presentation pose.
  const hipY = groundY - 10 * scale + breath;
  const legSwing = walk ? swing * 3.1 * scale : 0;
  const leg = (offset: number, phase: number) => {
    const lx = x + offset * scale;
    ctx.strokeStyle = '#26313D'; ctx.lineWidth = 3.4 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(lx, hipY); ctx.lineTo(lx + phase, groundY - 3 * scale); ctx.stroke();
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.8 * scale;
    ctx.beginPath(); ctx.moveTo(lx + phase - 1.5 * scale, groundY - 2.6 * scale);
    ctx.lineTo(lx + phase + 2.2 * scale, groundY - 1.4 * scale); ctx.stroke();
  };
  leg(-2.7, legSwing); leg(2.7, -legSwing);

  // Striped prison trousers and jacket, shaded as cloth rather than a flat game token.
  const torsoW = 10.5 * scale, torsoH = crouch ? 11.5 * scale : 14 * scale;
  const torsoX = x - torsoW / 2, torsoY = top + 10 * scale;
  const cloth = ctx.createLinearGradient(torsoX, torsoY, torsoX + torsoW, torsoY);
  cloth.addColorStop(0, '#F1F0E9'); cloth.addColorStop(.42, '#D5D8D8'); cloth.addColorStop(1, '#89939B');
  ctx.fillStyle = cloth; ctx.strokeStyle = '#202833'; ctx.lineWidth = .8 * scale;
  ctx.beginPath(); ctx.roundRect(torsoX, torsoY, torsoW, torsoH, 2.6 * scale); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(torsoX, torsoY, torsoW, torsoH, 2.6 * scale); ctx.clip();
  ctx.fillStyle = '#263442';
  for (let sy = torsoY + 2 * scale; sy < torsoY + torsoH; sy += 3.7 * scale) {
    ctx.fillRect(torsoX, sy, torsoW, 1.45 * scale);
  }
  ctx.restore();

  // Articulated arms with restrained idle/conversation/walk motion.
  const shoulderY = torsoY + 3.5 * scale;
  const armAngle = swing * .34;
  for (const side of [-1, 1]) {
    const sx = x + side * 5 * scale;
    const ex = sx + side * (2.2 + armAngle * 3) * scale;
    ctx.strokeStyle = '#AAB3B9'; ctx.lineWidth = 2.8 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, shoulderY); ctx.lineTo(ex, shoulderY + 7 * scale); ctx.stroke();
    ctx.fillStyle = '#B98265'; ctx.beginPath(); ctx.arc(ex, shoulderY + 7 * scale, 1.55 * scale, 0, Math.PI * 2); ctx.fill();
  }

  // Neck, face, hair and team-coded cap. Facial shading adds volume at board scale.
  const headY = torsoY - 3.3 * scale + (ambientPose === 'converse' ? Math.sin(time * 3.4 + x) * .35 * scale : 0);
  ctx.fillStyle = '#A96F54'; ctx.fillRect(x - 1.2 * scale, headY + 2.3 * scale, 2.4 * scale, 2.2 * scale);
  const face = ctx.createRadialGradient(x - 1.3 * scale, headY - 1.5 * scale, .5, x, headY, 4.5 * scale);
  face.addColorStop(0, '#F0C5A5'); face.addColorStop(.7, '#C88F70'); face.addColorStop(1, '#80523F');
  ctx.fillStyle = face; ctx.strokeStyle = '#392D29'; ctx.lineWidth = 0.65 * scale;
  ctx.beginPath(); ctx.ellipse(x, headY, 3.7 * scale, 4.6 * scale, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#342820'; ctx.beginPath(); ctx.ellipse(x - facingDir * .2 * scale, headY - 3.2 * scale, 3.8 * scale, 1.8 * scale, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.hex; ctx.beginPath();
  ctx.moveTo(x - 4.6 * scale, headY - 3.1 * scale); ctx.lineTo(x + 4.6 * scale, headY - 3.1 * scale);
  ctx.lineTo(x + 3.2 * scale, headY - 5.4 * scale); ctx.lineTo(x - 3.2 * scale, headY - 5.4 * scale);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.darkHex; ctx.fillRect(x - 4.2 * scale + facingDir * 1.2 * scale, headY - 2.6 * scale, 7.8 * scale, 1.1 * scale);
  ctx.restore();
}

/**
 * Renders a playable Corrupt Police officer piece on the outer 60-cell track:
 * unmistakably differentiated from both striped inmates and dark background ambient guards
 * via a gold-trimmed team pedestal, ivory-crowned peaked captain cap with team band,
 * team epaulets, diagonal gold sash, star badge, and officer baton.
 */
export function drawPolicePawn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  liftZ: number,
  color: PlayerColor,
  scale: number,
  highlighted: boolean,
  selected: boolean,
  facingDir: 1 | -1,
  time: number,
  pawnFinish: PawnFinishId = 'classic'
) {
  const pal = PAWN_FINISH_PALETTES[pawnFinish][color];
  ctx.save();

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.beginPath();
  ctx.ellipse(x + 1.5, y + 2, 11.4 * scale, 5.6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawY = y - liftZ;

  // Highlight / selection halo
  if (highlighted || selected) {
    const pulse = selected ? 1 : 0.55 + 0.45 * Math.sin(time * 7);
    ctx.strokeStyle = selected ? '#FACC15' : '#F59E0B';
    ctx.globalAlpha = pulse;
    ctx.lineWidth = selected ? 2.7 : 2.1;
    ctx.beginPath();
    ctx.ellipse(x, drawY + 1, 14.8 * scale, 7.9 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Team pedestal base with double brass ring
  ctx.fillStyle = pal.darkHex;
  ctx.beginPath();
  ctx.ellipse(x, drawY + 1.8, 10.8 * scale, 5.3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.hex;
  ctx.beginPath();
  ctx.ellipse(x, drawY - 0.6, 9.8 * scale, 4.8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.35;
  ctx.stroke();

  // Slate-navy officer coat & broad shoulders (distinct from striped inmates and black ambient guards)
  const bodyW = 12.4 * scale;
  const bodyH = 16.4 * scale;
  const bx = x - bodyW / 2;
  const by = drawY - bodyH - 1;

  // Nightstick / baton held along outer side
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.6 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + facingDir * 6.8 * scale, by + 6.5 * scale);
  ctx.lineTo(x + facingDir * 9.8 * scale, by + 13.8 * scale);
  ctx.stroke();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.0 * scale;
  ctx.beginPath();
  ctx.moveTo(x + facingDir * 6.8 * scale, by + 6.5 * scale);
  ctx.lineTo(x + facingDir * 7.6 * scale, by + 8.3 * scale);
  ctx.stroke();

  // Shoulders
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#090D16';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(bx - 2.2 * scale, by + 2.0 * scale, bodyW + 4.4 * scale, 8.6 * scale, 3 * scale);
  ctx.fill();
  ctx.stroke();

  // Team-colored shoulder epaulets
  ctx.fillStyle = pal.hex;
  ctx.fillRect(bx - 2.0 * scale, by + 2.1 * scale, 3.6 * scale, 2.3 * scale);
  ctx.fillRect(bx + bodyW - 1.6 * scale, by + 2.1 * scale, 3.6 * scale, 2.3 * scale);

  const coatGrad = ctx.createLinearGradient(bx, by, bx + bodyW, by);
  coatGrad.addColorStop(0, '#475569');
  coatGrad.addColorStop(0.5, '#273549');
  coatGrad.addColorStop(1, '#1E293B');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.roundRect(bx, by, bodyW, bodyH, 3 * scale);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.strokeRect(bx, by, bodyW, bodyH);

  // Diagonal gold officer sash + brass belt + star chest badge
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.8 * scale;
  ctx.beginPath();
  ctx.moveTo(bx + 1.6 * scale, by + 1.5 * scale);
  ctx.lineTo(bx + bodyW - 1.6 * scale, by + bodyH * 0.62);
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(bx + 0.5, by + bodyH * 0.58, bodyW - 1, 2.0 * scale);
  ctx.beginPath();
  ctx.arc(x + facingDir * 1.5 * scale, by + 4.5 * scale, 2.1 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // Head + high-contrast ivory-crowned Lecumberri captain cap with team band
  const headY = by - 4.6 * scale;
  const headGrad = ctx.createRadialGradient(
    x - 1.2 * scale,
    headY - 1.2 * scale,
    0.8,
    x,
    headY,
    5.0 * scale
  );
  headGrad.addColorStop(0, '#F4D1B8');
  headGrad.addColorStop(1, '#C59170');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(x, headY, 4.7 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Ivory/white peaked captain cap crown (pops cleanly over dark courtyard & tiles)
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(x - 5.6 * scale, headY - 2.3 * scale);
  ctx.lineTo(x + 5.6 * scale, headY - 2.3 * scale);
  ctx.lineTo(x + 6.4 * scale, headY - 5.9 * scale);
  ctx.lineTo(x - 6.4 * scale, headY - 5.9 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Bright team-colored cap band
  ctx.fillStyle = pal.hex;
  ctx.fillRect(x - 5.4 * scale, headY - 3.3 * scale, 10.8 * scale, 1.8 * scale);

  // Gold cap star emblem & glossy dark visor
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(x + facingDir * 0.7 * scale, headY - 4.4 * scale, 1.45 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#020617';
  ctx.fillRect(
    x - 3.6 * scale + facingDir * 1.6 * scale,
    headY - 1.7 * scale,
    8.6 * scale,
    1.7 * scale
  );

  ctx.restore();
}
