// Local exploratory warnings only. Thresholds are not validated accuracy claims.
export function partialSignals({faceCount, categories, landmarks, width, height} = {}) {
  const result = {faceCount, eyeClosure:'unknown', occlusion:'unknown',
    rollTilt:false, photoAccepted:false, validated:false};
  if (faceCount !== 1) return result;
  const scores = ['eyeBlinkLeft','eyeBlinkRight'].map(name => {
    const matches = (categories || []).filter(c => c.categoryName === name);
    return matches.length === 1 ? matches[0].score : null;
  });
  const valid = scores.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1);
  // Conservative baseline candidate: no claim that low scores mean open eyes.
  if (valid && scores.some(v => v >= .5)) result.eyeClosure = 'suspected';
  const a = landmarks?.[33], b = landmarks?.[263];
  if ([a?.x,a?.y,b?.x,b?.y,width,height].every(v => typeof v === 'number' && Number.isFinite(v)) && width > 0 && height > 0) {
    const dx = Math.abs((b.x-a.x)*width), dy = Math.abs((b.y-a.y)*height);
    if (dx > 0) result.rollTilt = Math.atan2(dy,dx)*180/Math.PI > 15;
  }
  return result;
}
