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

  // Tailoring details: collar, stitched seams, chest pocket and worn fabric folds.
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 41, 59, .72)';
  ctx.lineWidth = .62 * scale;
  ctx.beginPath();
  ctx.moveTo(x - 3.2 * scale, torsoY + 1.1 * scale);
  ctx.lineTo(x, torsoY + 4.2 * scale);
  ctx.lineTo(x + 3.2 * scale, torsoY + 1.1 * scale);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = .55 * scale;
  ctx.beginPath();
  ctx.moveTo(torsoX + 1.2 * scale, torsoY + 5.2 * scale);
  ctx.lineTo(torsoX + 1.2 * scale, torsoY + torsoH - 1.5 * scale);
  ctx.moveTo(torsoX + torsoW - 1.2 * scale, torsoY + 5.2 * scale);
  ctx.lineTo(torsoX + torsoW - 1.2 * scale, torsoY + torsoH - 1.5 * scale);
  ctx.stroke();
  ctx.fillStyle = 'rgba(35, 48, 61, .82)';
  ctx.fillRect(x + 1.2 * scale, torsoY + 5.2 * scale, 3.2 * scale, 3.1 * scale);
  ctx.strokeStyle = 'rgba(248,250,252,.42)';
  ctx.strokeRect(x + 1.2 * scale, torsoY + 5.2 * scale, 3.2 * scale, 3.1 * scale);
  ctx.fillStyle = '#C6A56A';
  ctx.fillRect(x - .45 * scale, torsoY + 5.1 * scale, .9 * scale, 1.8 * scale);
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

  const groundY = y - liftZ;
  const breath = Math.sin(time * 2.1 + x * 0.02) * 0.38 * scale;
  const sway = Math.sin(time * 1.7 + x * 0.015) * 0.55 * scale;
  const stride = Math.sin(time * 5.4 + x * 0.04) * 0.65 * scale;

  // Contact shadow and team-colored base stay locked to the logical board tile.
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, 11.4 * scale, 5.4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (highlighted || selected) {
    ctx.globalAlpha = selected ? 1 : 0.55 + 0.45 * Math.sin(time * 7);
    ctx.strokeStyle = selected ? '#F8FAFC' : '#F59E0B';
    ctx.lineWidth = selected ? 2.5 * scale : 1.8 * scale;
    ctx.beginPath();
    ctx.ellipse(x, groundY + 1, 14.8 * scale, 7.9 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = pal.darkHex;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 1.5 * scale, 10.8 * scale, 5.2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#D6B66B';
  ctx.lineWidth = 1.1 * scale;
  ctx.beginPath();
  ctx.ellipse(x, groundY, 9.8 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Legs, polished black boots and restrained idle movement.
  const hipY = groundY - 8.2 * scale + breath;
  for (const side of [-1, 1]) {
    const legX = x + side * 3.1 * scale;
    const footSwing = side * stride;
    ctx.strokeStyle = '#172235';
    ctx.lineWidth = 3.1 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(legX, hipY);
    ctx.lineTo(legX + footSwing * 0.55, groundY - 2.7 * scale);
    ctx.stroke();
    ctx.strokeStyle = '#080D16';
    ctx.lineWidth = 3.1 * scale;
    ctx.beginPath();
    ctx.moveTo(legX + footSwing * 0.55, groundY - 2.7 * scale);
    ctx.lineTo(legX + footSwing + side * 2.0 * scale, groundY - 1.4 * scale);
    ctx.stroke();
  }

  const bodyW = 12.8 * scale;
  const bodyH = 15.6 * scale;
  const bx = x - bodyW / 2 + sway * 0.18;
  const by = groundY - bodyH - 7.2 * scale + breath;

  // Arms are drawn behind the coat; one hand rests near the belt.
  for (const side of [-1, 1]) {
    const shoulderX = x + side * 5.1 * scale;
    const shoulderY = by + 4.1 * scale;
    const elbowX = shoulderX + side * (2.0 + stride * 0.25) * scale;
    const elbowY = by + 10.2 * scale;
    ctx.strokeStyle = '#26364B';
    ctx.lineWidth = 3.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(x + side * 4.4 * scale, by + 13.4 * scale);
    ctx.stroke();
    ctx.fillStyle = '#C58E70';
    ctx.beginPath();
    ctx.arc(x + side * 4.4 * scale, by + 13.4 * scale, 1.45 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tailored navy uniform with volumetric light, seams and collar.
  const coat = ctx.createLinearGradient(bx, by, bx + bodyW, by);
  coat.addColorStop(0, '#52627A');
  coat.addColorStop(.22, '#263B58');
  coat.addColorStop(.58, '#172941');
  coat.addColorStop(1, '#0B1729');
  ctx.fillStyle = coat;
  ctx.strokeStyle = '#07111F';
  ctx.lineWidth = .9 * scale;
  ctx.beginPath();
  ctx.roundRect(bx, by, bodyW, bodyH, 3.2 * scale);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(210,224,242,.34)';
  ctx.lineWidth = .65 * scale;
  ctx.beginPath();
  ctx.moveTo(x, by + 3.5 * scale);
  ctx.lineTo(x, by + bodyH - 2 * scale);
  ctx.stroke();

  // Shoulder boards, collar, belt and readable chest insignia.
  ctx.fillStyle = pal.hex;
  ctx.fillRect(bx - .8 * scale, by + 2.2 * scale, 4.1 * scale, 2.0 * scale);
  ctx.fillRect(bx + bodyW - 3.3 * scale, by + 2.2 * scale, 4.1 * scale, 2.0 * scale);
  ctx.fillStyle = '#0B1422';
  ctx.beginPath();
  ctx.moveTo(x - 3.4 * scale, by + 1.4 * scale);
  ctx.lineTo(x, by + 5.1 * scale);
  ctx.lineTo(x + 3.4 * scale, by + 1.4 * scale);
  ctx.lineTo(x + 1.4 * scale, by + 7.0 * scale);
  ctx.lineTo(x - 1.4 * scale, by + 7.0 * scale);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#C7A45B';
  ctx.fillRect(bx + .5 * scale, by + bodyH * .67, bodyW - scale, 1.8 * scale);
  ctx.fillStyle = '#E8C875';
  ctx.fillRect(x - 1.15 * scale, by + bodyH * .64, 2.3 * scale, 3.0 * scale);
  ctx.fillStyle = '#E8D7A8';
  ctx.beginPath();
  ctx.arc(x + facingDir * 2.2 * scale, by + 7.4 * scale, 1.25 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Neck and face, with cheek shadow and a clean profile line.
  const headY = by - 4.1 * scale;
  ctx.fillStyle = '#A96F54';
  ctx.fillRect(x - 1.7 * scale, headY + 2.2 * scale, 3.4 * scale, 4.0 * scale);
  const face = ctx.createRadialGradient(
    x - 1.5 * scale, headY - 1.6 * scale, .4 * scale,
    x, headY, 5.2 * scale
  );
  face.addColorStop(0, '#F2C9A9');
  face.addColorStop(.68, '#D29A78');
  face.addColorStop(1, '#875A46');
  ctx.fillStyle = face;
  ctx.strokeStyle = '#352B2A';
  ctx.lineWidth = .75 * scale;
  ctx.beginPath();
  ctx.ellipse(x, headY, 4.35 * scale, 5.0 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hairline and peaked service cap.
  ctx.fillStyle = '#292A2C';
  ctx.beginPath();
  ctx.ellipse(x - facingDir * .35 * scale, headY - 3.5 * scale, 4.0 * scale, 2.0 * scale, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  const capY = headY - 2.2 * scale;
  const cap = ctx.createLinearGradient(x, capY - 5.2 * scale, x, capY + 1.5 * scale);
  cap.addColorStop(0, '#F8FAFC');
  cap.addColorStop(.65, '#DCE3EA');
  cap.addColorStop(1, '#8C9AA9');
  ctx.fillStyle = cap;
  ctx.strokeStyle = '#101B2B';
  ctx.lineWidth = .85 * scale;
  ctx.beginPath();
  ctx.moveTo(x - 5.8 * scale, capY);
  ctx.lineTo(x - 5.0 * scale, capY - 4.9 * scale);
  ctx.quadraticCurveTo(x, capY - 6.3 * scale, x + 5.0 * scale, capY - 4.9 * scale);
  ctx.lineTo(x + 5.8 * scale, capY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.hex;
  ctx.fillRect(x - 5.4 * scale, capY - 1.0 * scale, 10.8 * scale, 1.55 * scale);

  // Red/blue rotating beacon: visual identity only, no effect on game state.
  const beaconPhase = Math.sin(time * 8.5);
  const beaconColor = beaconPhase >= 0 ? '#EF4444' : '#38BDF8';
  ctx.globalAlpha = .72 + Math.abs(beaconPhase) * .28;
  ctx.fillStyle = beaconColor;
  ctx.shadowColor = beaconColor;
  ctx.shadowBlur = 5 * scale;
  ctx.beginPath();
  ctx.ellipse(x, capY - 5.0 * scale, 2.0 * scale, .9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#C9A85F';
  ctx.beginPath();
  ctx.arc(x, capY - 1.0 * scale, 1.0 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
