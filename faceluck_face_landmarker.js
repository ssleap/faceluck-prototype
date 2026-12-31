// Opt-in IMAGE PoC. Only static assets are fetched; input is a local blob URL.
const version = '0.10.22-rc.20250304';
const base = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}`;
const model = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
let landmarkerPromise;
const partialModule = import('./partial_detection.mjs');

function getLandmarker() {
  landmarkerPromise ??= (async () => {
    const { FaceLandmarker, FilesetResolver } = await import(`${base}/+esm`);
    const files = await FilesetResolver.forVisionTasks(`${base}/wasm`);
    return FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: model, delegate: 'CPU' },
      runningMode: 'IMAGE',
      numFaces: 10,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    });
  })().catch(() => {
    landmarkerPromise = undefined;
    throw new Error('landmarker_unavailable');
  });
  return landmarkerPromise;
}

window.faceluckMeasureFace = async function(imageUrl) {
  // Reject remote input even if a future caller accidentally supplies it.
  if (!imageUrl.startsWith('blob:')) return JSON.stringify({ status: 'unavailable' });
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = imageUrl;
    });
    const landmarker = await getLandmarker();
    const result = landmarker.detect(image);
    const faces = result.faceLandmarks || [];
    // Never expose/store the full landmark array. Single-face only: detector
    // selection order is not assumed to match Landmarker face order.
    const anchors = {};
    if (faces.length === 1) {
      // Model-right: corners 33/133, upper/lower lids 159/145.
      // Model-left: corners 362/263, upper/lower lids 386/374.
      // Extra anchors stay in tab memory; the v1 AI serializer is unchanged.
      // + brows (70/107, 300/336, 105/334) nose tip (1), nose wings (129/358) and lip centre (13/14) for the
      // traditional measurements (삼정·눈썹); still only these anchors.
      for (const index of [10, 152, 234, 454, 133, 362, 98, 327, 61, 291,
        33, 159, 145, 263, 386, 374, 70, 107, 300, 336, 105, 334, 1, 129, 358, 13, 14]) {
        const point = faces[0][index];
        if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) {
          anchors[index] = [point.x, point.y];
        }
      }
    }
    const {partialSignals} = await partialModule;
    const partialReview = partialSignals({faceCount: faces.length,
      categories: result.faceBlendshapes?.[0]?.categories,
      landmarks: faces.length === 1 ? faces[0] : undefined,
      width: image.naturalWidth, height: image.naturalHeight});
    return JSON.stringify({
      partialReview,
      status: 'ok', faceCount: faces.length,
      width: image.naturalWidth, height: image.naturalHeight, anchors,
    });
  } catch (_) {
    // No error/image/coordinate logging and no synthetic success values.
    return JSON.stringify({ status: 'unavailable' });
  } finally {
    image.onload = null;
    image.onerror = null;
    image.removeAttribute('src');
  }
};

// Side photo: a few midline points (nose, lips, chin) and the head turn, so the
// app can read the profile. A turned head is also measured mirrored, because
// the model reads left and right slightly differently and the average is far
// steadier. The photo and these points stay in tab memory.
window.faceluckMeasureSide = async function(imageUrl) {
  if (!imageUrl.startsWith('blob:')) return JSON.stringify({ status: 'unavailable' });
  const image = new Image();
  try {
    image.src = imageUrl;
    await image.decode();
    const width = image.naturalWidth, height = image.naturalHeight;
    const landmarker = await getLandmarker();
    const view = result => {
      const matrix = result.facialTransformationMatrixes?.[0]?.data;
      const points = {};
      for (const index of [2, 4, 9, 17, 152, 168, 199]) {
        const { x, y } = result.faceLandmarks[0][index];
        points[index] = [x, y];
      }
      return { yaw: Math.atan2(matrix[8], matrix[10]) * 180 / Math.PI, points };
    };
    const first = landmarker.detect(image);
    const faceCount = first.faceLandmarks.length;
    const views = faceCount === 1 ? [view(first)] : [];
    if (views.length && Math.abs(views[0].yaw) >= 25) {
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      context.translate(width, 0); context.scale(-1, 1); context.drawImage(image, 0, 0);
      const mirrored = landmarker.detect(canvas);
      if (mirrored.faceLandmarks.length === 1) views.push(view(mirrored));
    }
    return JSON.stringify({ status: 'ok', faceCount, width, height, views });
  } catch (_) {
    return JSON.stringify({ status: 'unavailable' });
  } finally {
    image.removeAttribute('src');
  }
};

// The side photo is taken by itself; a turned head may miss the screen change.
let beepContext;
window.faceluckBeep = function() {
  try {
    beepContext ??= new AudioContext();
    const tone = beepContext.createOscillator(), volume = beepContext.createGain();
    const now = beepContext.currentTime;
    tone.frequency.value = 1320;
    volume.gain.setValueAtTime(0.15, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    tone.connect(volume).connect(beepContext.destination);
    tone.start(now); tone.stop(now + 0.45);
    navigator.vibrate?.(200);
  } catch (_) { /* sound is a convenience only */ }
};
