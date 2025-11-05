// === COMMANDO Voice Assistant (Always-On + Anti-Feedback + Smarter Commands) ===
document.addEventListener("DOMContentLoaded", () => {

  // ---------- DOM ELEMENTS ----------
  const chatBox = document.getElementById("chat-box");
  const userInput = document.getElementById("user-input");
  const sendBtn = document.getElementById("send-btn");
  const voiceBtn = document.getElementById("voice-btn");
  const timeDisplay = document.getElementById("time-display");
  const enableVoiceBtn = document.getElementById("enable-voice");
  const voicePrompt = document.getElementById("voice-permission-prompt");

  // Add Always-On toggle button
  const toggleContainer = document.createElement("div");
  toggleContainer.style.textAlign = "center";
  toggleContainer.style.marginTop = "8px";
  toggleContainer.innerHTML =
    `<button id="always-toggle" class="big-btn">Always-On: OFF</button>`;
  document.querySelector(".chat-container").appendChild(toggleContainer);
  const alwaysBtn = document.getElementById("always-toggle");
  let alwaysOn = false;

  // ---------- TIME DISPLAY ----------
  function updateSystemTime() {
    const now = new Date();
    timeDisplay.textContent = now.toLocaleTimeString("en-GB", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }
  setInterval(updateSystemTime, 1000);
  updateSystemTime();

  // ---------- VISUALIZER ----------
  function visualize() {
    const wf = document.querySelector(".wave-visualizer");
    if (!wf) return;
    const intensity = Math.random() * 0.6 + 0.7;
    wf.style.transform = `scaleY(${intensity})`;
  }
  let vizInt;
  function startViz() {
    vizInt = setInterval(visualize, 120);
    voiceBtn.classList.add("listening");
  }
  function stopViz() {
    clearInterval(vizInt);
    voiceBtn.classList.remove("listening");
    const wf = document.querySelector(".wave-visualizer");
    if (wf) wf.style.transform = "scaleY(1)";
  }

  // ---------- SOUND PATHS ----------
  const soundPaths = {
    startup: "assets/sounds/jarvis_startup.mp3",
    activate: "assets/sounds/jarvis_activate.mp3",
    process: "assets/sounds/jarvis_process.mp3",
    shutdown: "assets/sounds/jarvis_shutdown.mp3"
  };

  // ---------- STATE ----------
  let isSpeaking = false;
  let wasListeningBeforeSpeak = false;
  let isListening = false;

  // ---------- SPEECH RECOGNITION ----------
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    // Use continuous mode so the assistant can keep listening (restart logic still present)
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";
  }

  // Detect whether the page is in a secure context (required for microphone in many browsers)
  const isSecureContext = (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');

  // ---------- VOICE SELECTION ----------
  let voice = null;
  function pickVoice() {
    const v = speechSynthesis.getVoices();
    voice =
      v.find(e => /UK|Male|Daniel|Brian|David|George/i.test(e.name)) ||
      v.find(e => /English/i.test(e.lang)) ||
      v[0];
  }
  window.speechSynthesis.onvoiceschanged = pickVoice;
  pickVoice();

  // ---------- AUDIO PLAYBACK ----------
  function playSound(name, vol = 0.5, delay = 0, resume = true) {
    const path = soundPaths[name];
    if (!path) return Promise.resolve();
    return new Promise(resolve => {
      setTimeout(() => {
        if (recognition && isListening) try { recognition.stop(); } catch {}
        const a = new Audio(path);
        a.volume = vol;
        a.play().catch(() => {});
        a.onended = () => {
          if (resume && recognition && alwaysOn && !isSpeaking) {
            try { recognition.start(); } catch {}
          }
          resolve();
        };
        setTimeout(resolve, 2000);
      }, delay);
    });
  }

  // ---------- SPEAK TEXT ----------
  function speakText(text) {
    if (!("speechSynthesis" in window)) return;
    if (recognition && isListening) {
      try { recognition.stop(); } catch {}
      wasListeningBeforeSpeak = true;
    } else wasListeningBeforeSpeak = false;

    isSpeaking = true;
    playSound("process", 0.15, 80, false);
    const utter = new SpeechSynthesisUtterance(text);
    utter.voice = voice;
    utter.lang = "en-GB";
    utter.pitch = 0.7;
    utter.rate = 0.9;
    utter.volume = 0.9;
    utter.onend = () => {
      isSpeaking = false;
      if (alwaysOn && recognition) {
        try { recognition.start(); } catch {}
      } else if (wasListeningBeforeSpeak && recognition) {
        try { recognition.start(); } catch {}
      }
    };
    setTimeout(() => speechSynthesis.speak(utter), 250);
  }

  // Small helper to show guidance when microphone isn't available due to insecure context
  function showInsecureContextNotice() {
    if (!isSecureContext) {
      if (voicePrompt) voicePrompt.classList.remove('hidden');
      addMessage('Microphone access requires serving this page over HTTPS or running on localhost. Start a local server (see console/help) and reload.', 'bot');
    }
  }

  // ---------- CHAT UI ----------
  function addMessage(t, sender = "bot") {
    const d = document.createElement("div");
    d.classList.add("message", sender === "user" ? "user-message" : "bot-message");
    d.textContent = t;
    chatBox.appendChild(d);
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  // ---------- SMART COMMAND HANDLER ----------
  function botReply(msg) {
    const lower = msg.toLowerCase().trim();
    const cleaned = lower
      .replace(/\s+/g, " ")
      .replace(/you\s*tube/g, "youtube")
      .replace(/dot\s*com/g, "")
      .replace(/please/g, "");

    if (cleaned.includes("hello") || cleaned.includes("hi")) {
      return "Hello sir, systems ready.";
    }

    if (cleaned.includes("time") || cleaned.includes("clock")) {
      return `It is ${new Date().toLocaleTimeString()}.`;
    }

    // --- Universal "open <site>" command ---
    if (/open\s+([a-z0-9.\- ]+)/.test(cleaned)) {
      const match = cleaned.match(/open\s+([a-z0-9.\- ]+)/);
      let site = match[1].trim();
      site = site.replace(/\s+/g, "");
      if (!site.includes(".")) site += ".com";
      const url = `https://${site}`;
      window.open(url, "_blank");
      return `Opening ${site}, sir.`;
    }

    if (cleaned.includes("play music") || cleaned.includes("start music")) {
      window.open("https://youtu.be/wCTmWy43HgM","_blank");
      return "Executing music protocol.";
    }
    if (cleaned.includes("play i am done") || cleaned.includes("start music")) {
      window.open("https://youtu.be/t5OKlU0icRs?si=v2OEmJ-xzCaihfqn","_blank");
      return "Executing music protocol.";
    }

    if (cleaned.includes("shutdown") || cleaned.includes("shut down") || cleaned.includes("bye")) {
      alwaysOn = false;
      try { if (recognition && isListening) recognition.stop(); } catch {}
      playSound("shutdown", 0.25, 0, false);
      alwaysBtn.textContent = "Always-On: OFF";
      return "Shutting down systems. Goodbye sir.";
    }

    if (cleaned.includes("joke")) {
      const jokes = [
        "What does Iron Man use to fix his suit? COMMANDO tape.",
        "Why did the AI cross the road? To optimize the chicken's route.",
        "Sir, my favourite mode is low-power sarcasm."
      ];
      return jokes[Math.floor(Math.random() * jokes.length)];
    }

    return "Command not recognized. Try 'time', 'open YouTube', or 'play music'.";
  }

  async function processInput(message) {
    if (!message.trim()) return;
    addMessage(message, "user");
    userInput.value = "";
    const reply = botReply(message);
    addMessage(reply, "bot");
    speakText(reply);
  }

  // ---------- RECOGNITION EVENTS ----------
  if (recognition) {
    recognition.onstart = () => { isListening = true; startViz(); };
    recognition.onend = () => {
      isListening = false; stopViz();
      if (alwaysOn && !isSpeaking) {
        try { recognition.start(); } catch {}
      }
    };
    recognition.onresult = (event) => {
      if (isSpeaking) return;
      // Prefer the latest final transcript; fall back to best interim when appropriate.
      const results = Array.from(event.results);
      const finals = results.filter(r => r.isFinal);
      if (finals.length) {
        const lastFinal = finals[finals.length - 1];
        processInput(lastFinal[0].transcript.trim());
      } else {
        // Optional: show interim transcript in console for debugging
        const interim = results[results.length - 1][0].transcript.trim();
        console.debug('interim transcript:', interim);
      }
    };
    // Report common recognition errors and show useful UI hints
    recognition.onerror = (e) => {
      console.warn('SpeechRecognition error', e && e.error);
      const err = (e && e.error) || 'unknown';
      if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'permission-denied') {
        addMessage('Microphone permission denied. Click "Enable Voice" and allow microphone access.', 'bot');
        if (voicePrompt) voicePrompt.classList.remove('hidden');
      } else if (err === 'no-speech' || err === 'aborted') {
        // try to restart when alwaysOn is enabled
        if (alwaysOn && !isSpeaking) {
          try { recognition.start(); } catch (err2) { console.warn('restart failed', err2); }
        }
      } else if (err === 'network') {
        addMessage('Speech recognition network error. Check your connection.', 'bot');
      } else {
        // generic fallback
        addMessage('Voice system encountered an error: ' + err + '.', 'bot');
      }
    };
    recognition.onspeechend = () => { /* handled by onend */ };
  }

  // ---------- INPUT / BUTTONS ----------
  sendBtn.addEventListener("click", () => processInput(userInput.value.trim()));
  userInput.addEventListener("keypress", (e) => { if (e.key === "Enter") sendBtn.click(); });

  async function startRecognitionSafely() {
    if (!recognition || isListening) return;
    if (!isSecureContext) {
      showInsecureContextNotice();
      console.warn('Insecure context - microphone may be blocked. Serve via https:// or localhost.');
      return;
    }

    // Optionally check permission state (may not be supported in all browsers)
    try {
      if (navigator.permissions && navigator.permissions.query) {
        const p = await navigator.permissions.query({ name: 'microphone' });
        if (p.state === 'denied') {
          addMessage('Microphone is blocked in browser settings. Please allow microphone access.', 'bot');
          if (voicePrompt) voicePrompt.classList.remove('hidden');
          return;
        }
      }
    } catch (e) { /* ignore permission query failures */ }

    await playSound('activate', 0.18, 0, false);
    try { recognition.start(); } catch (err) { console.warn('recognition.start failed', err); }
  }

  voiceBtn.addEventListener("click", () => {
    if (!recognition) return;
    if (!isListening) startRecognitionSafely();
    else try { recognition.stop(); } catch (err) { console.warn('stop failed', err); }
  });

  if (enableVoiceBtn) {
    enableVoiceBtn.addEventListener("click", async () => {
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        addMessage('Microphone enabled.', 'bot');
        voicePrompt.classList.add('hidden');
        startRecognitionSafely();
      } catch (err) {
        console.warn('getUserMedia failed', err);
        addMessage('Mic permission denied or unavailable. Check browser settings.', 'bot');
      }
    });
  }

  // ---------- ALWAYS-ON TOGGLE ----------
  alwaysBtn.addEventListener("click", () => {
    alwaysOn = !alwaysOn;
    alwaysBtn.textContent = `Always-On: ${alwaysOn ? "ON" : "OFF"}`;
    if (alwaysOn && recognition && !isListening) {
      addMessage("Always-On Listening enabled.", "bot");
      startRecognitionSafely();
    } else if (!alwaysOn && recognition) {
      addMessage("Always-On Listening disabled.", "bot");
      try { recognition.stop(); } catch {}
    }
  });

  // ---------- INITIALIZATION ----------
  async function init() {
    // If not secure, show hint early so user knows why voice might fail
    showInsecureContextNotice();
    await playSound('startup', 0.18, 0, false);
    addMessage("Booting COMMANDO core...", "bot");
    await new Promise(r => setTimeout(r, 900));
    const h = new Date().getHours();
    const g = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    const msg = `${g}, Adarsh sir. Systems online.`;
    addMessage(msg, "bot");
    speakText(msg);
  }
  init();
});