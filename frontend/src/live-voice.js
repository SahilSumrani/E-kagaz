export function createLiveVoiceClient({ caseId, csrfToken, language, onState, onTranscript, onDraftGenerating, onDraft, onError }) {
  let ws = null;
  let audioCtx = null;
  let micStream = null;
  let micNode = null;
  let micSource = null;
  let micActive = false;
  let nextPlayTime = 0;
  const activeSources = new Set();

  function ensureAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function flushPlayback() {
    for (const src of activeSources) {
      try {
        src.stop();
      } catch {
        // Already stopped.
      }
    }
    activeSources.clear();
    if (audioCtx) {
      nextPlayTime = audioCtx.currentTime;
    }
  }

  function playPcm24k(arrayBuffer) {
    const ctx = ensureAudioContext();
    const int16 = new Int16Array(arrayBuffer);
    if (int16.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, int16.length, 24000);
    const channel = audioBuffer.getChannelData(0);
    for (let i = 0; i < int16.length; i++) {
      channel[i] = int16[i] / 32768;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    const startAt = Math.max(ctx.currentTime + 0.02, nextPlayTime);
    source.start(startAt);
    nextPlayTime = startAt + audioBuffer.duration;
    activeSources.add(source);
    source.onended = () => {
      activeSources.delete(source);
      if (activeSources.size === 0 && ws && ws.readyState === WebSocket.OPEN) {
        onState?.(micActive ? 'listening' : 'ready');
      }
    };
    onState?.('speaking');
  }

  function start() {
    ensureAudioContext();
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${location.host}/ws/live/${encodeURIComponent(caseId)}?csrf=${encodeURIComponent(csrfToken)}&language=${encodeURIComponent(language)}`;
    onState?.('connecting');
    ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';

    ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        playPcm24k(event.data);
        return;
      }
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'ready') {
          onState?.('briefing');
        } else if (msg.type === 'interrupted') {
          flushPlayback();
          onState?.(micActive ? 'listening' : 'ready');
        } else if (msg.type === 'output_transcription' && msg.text) {
          onTranscript?.({ role: 'assistant', text: msg.text });
        } else if (msg.type === 'input_transcription' && msg.text) {
          onTranscript?.({ role: 'user', text: msg.text });
        } else if (msg.type === 'draft_generating') {
          onDraftGenerating?.();
        } else if (msg.type === 'draft_ready' && msg.draft) {
          onDraft?.({ draft: msg.draft, format: msg.format || 'formal', language: msg.language, letter: msg.letter || null });
        } else if (msg.type === 'turn_complete') {
          if (activeSources.size === 0) {
            onState?.(micActive ? 'listening' : 'ready');
          }
        } else if (msg.type === 'error') {
          onError?.(msg.message || 'Live voice unavailable.');
        }
      } catch {
        // Ignore malformed text frames.
      }
    };

    ws.onerror = () => {
      onError?.('Live voice connection failed.');
    };

    ws.onclose = () => {
      stopMic();
      onState?.('closed');
    };
  }

  async function startMic() {
    if (micActive || !ws || ws.readyState !== WebSocket.OPEN) return false;
    const ctx = ensureAudioContext();
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    micSource = ctx.createMediaStreamSource(micStream);

    if (ctx.audioWorklet) {
      await ctx.audioWorklet.addModule('/static/pcm-processor.js');
      micNode = new AudioWorkletNode(ctx, 'pcm-capture-processor');
      micNode.port.onmessage = (e) => {
        if (ws && ws.readyState === WebSocket.OPEN && micActive) {
          ws.send(e.data);
        }
      };
      micSource.connect(micNode);
    } else {
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (e) => {
        if (!ws || ws.readyState !== WebSocket.OPEN || !micActive) return;
        const input = e.inputBuffer.getChannelData(0);
        const ratio = ctx.sampleRate / 16000;
        const outLen = Math.floor(input.length / ratio);
        const pcm = new Int16Array(outLen);
        for (let i = 0; i < outLen; i++) {
          const s = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)]));
          pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        ws.send(pcm.buffer);
      };
      const silence = ctx.createGain();
      silence.gain.value = 0;
      micSource.connect(processor);
      processor.connect(silence);
      silence.connect(ctx.destination);
      micNode = processor;
    }

    micActive = true;
    onState?.('listening');
    return true;
  }

  function stopMic() {
    micActive = false;
    if (micNode) {
      try { micNode.disconnect(); } catch {}
      micNode = null;
    }
    if (micSource) {
      try { micSource.disconnect(); } catch {}
      micSource = null;
    }
    if (micStream) {
      for (const track of micStream.getTracks()) {
        track.stop();
      }
      micStream = null;
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      onState?.(activeSources.size > 0 ? 'speaking' : 'ready');
    }
  }

  function reBrief() {
    if (ws && ws.readyState === WebSocket.OPEN) {
      flushPlayback();
      ws.send(JSON.stringify({ type: 'brief' }));
      onState?.('briefing');
    }
  }

  function stop() {
    stopMic();
    flushPlayback();
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'end' }));
        }
        ws.close();
      } catch {}
      ws = null;
    }
    if (audioCtx) {
      try { audioCtx.close(); } catch {}
      audioCtx = null;
    }
    onState?.('idle');
  }

  return {
    start,
    startMic,
    stopMic,
    reBrief,
    stop,
    isMicActive: () => micActive,
  };
}
