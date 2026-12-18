window.DoomAudio.initHandTracking = async function(btn) {
  if (btn.classList.contains('active')) return;
  btn.textContent = 'Starting GPU...';
  const vid = document.getElementById('camPreview');
  const cdn = ['https://cdn', 'jsdelivr', 'net/npm/@mediapipe/tasks-vision@0.10.14'].join('.');
  const vision = await import(cdn + '/vision_bundle.mjs');
  const fileset = await vision.FilesetResolver.forVisionTasks(cdn + '/wasm');
  const modelUrl = ['https://storage', 'googleapis', 'com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'].join('.');
  const lmkr = await vision.HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
    runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.5, minTrackingConfidence: 0.5
  });
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, frameRate: { ideal: 60 } } });
  vid.srcObject = stream; await vid.play(); vid.style.display = 'block';
  btn.classList.add('active'); btn.textContent = 'Hand Active';
  let lastT = -1, lastB = 0;
  const loop = () => {
    const now = performance.now();
    if (vid.currentTime !== lastT && vid.readyState >= 2) {
      lastT = vid.currentTime;
      const res = lmkr.detectForVideo(vid, now);
      if (res.landmarks && res.landmarks[0]) {
        const lm = res.landmarks[0];
        this.handState.active = true; this.handState.lastSeen = now;
        this.handState.targetRotY = (0.5 - lm[9].x) * 2.5;
        this.handState.targetRotX = (lm[9].y - 0.5) * 1.25;
        this.handState.ndcX = (1 - lm[8].x) * 2 - 1;
        this.handState.ndcY = -(lm[8].y * 2 - 1);
        this.handState.targetZoom = Math.max(1.75, Math.min(5.5, 5.1 - Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) * 13));
        this.handState.vortex = Math.hypot(lm[12].x - lm[0].x, lm[12].y - lm[0].y) < 0.17;
        if (Math.hypot(lm[8].x - lm[20].x, lm[8].y - lm[20].y) > 0.36 && !this.handState.vortex && now - lastB > 1500) {
          this.handState.blast = true; lastB = now;
        }
      } else if (now - this.handState.lastSeen > 450) {
        this.handState.active = false; this.handState.vortex = false;
      }
    }
    if ('requestVideoFrameCallback' in vid) vid.requestVideoFrameCallback(loop);
    else requestAnimationFrame(loop);
  };
  loop();
};

window.DoomAudio.initUI = function(canvas, onQ) {
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'h' && document.activeElement.tagName !== 'INPUT') {
      document.getElementById('hud').classList.toggle('ui-hidden');
      document.getElementById('controls-ui').classList.toggle('ui-hidden');
      document.getElementById('creator-box').classList.toggle('ui-hidden');
    }
  });
  document.getElementById('synthBtn').addEventListener('click', (e) => this.toggleDrone(e.target));
  document.getElementById('applyQuoteBtn').addEventListener('click', () => {
    const v = document.getElementById('customQuote').value.trim().toUpperCase();
    if (v && onQ) onQ(v);
  });
  document.getElementById('snapBtn').addEventListener('click', () => { this.takeSnap = true; });
  document.getElementById('audioFile').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (this.audioEl) this.audioEl.pause();
    this.audioEl = new Audio(URL.createObjectURL(f)); this.audioEl.loop = true;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.setup(ctx.createMediaElementSource(this.audioEl), ctx);
    this.audioEl.play();
  });
  document.getElementById('micBtn').addEventListener('click', async (e) => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.setup(ctx.createMediaStreamSource(s), ctx);
    e.target.classList.add('active');
  });
  document.getElementById('handBtn').addEventListener('click', (e) => this.initHandTracking(e.target));
  const recBtn = document.getElementById('recBtn'), ui = document.getElementById('controls-ui');
  recBtn.addEventListener('click', () => {
    if (this.recorder && this.recorder.state === 'recording') { this.recorder.stop(); return; }
    this.chunks = [];
    const stream = canvas.captureStream(60);
    this.recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    this.recorder.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.recorder.onstop = () => {
      ui.style.opacity = '1'; recBtn.textContent = 'Record Clip'; recBtn.classList.remove('recording');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(this.chunks, { type: 'video/webm' }));
      a.download = 'doctor-doom-3d.webm'; a.click();
    };
    this.recorder.start();
    ui.style.opacity = '0.15'; recBtn.textContent = 'Stop & Save'; recBtn.classList.add('recording');
  });
};
