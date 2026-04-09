const canvas = document.getElementById('tank');
const ctx = canvas.getContext('2d');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const statusText = document.getElementById('status-text');

// Blob state
const state = {
  happiness: 0.6,
  energy: 0.5,
  size: 1.0
};

// Create blobs
const blobs = [];
for (let i = 0; i < 5; i++) {
  blobs.push({
    x: 100 + Math.random() * 400,
    y: 100 + Math.random() * 200,
    baseR: 12 + Math.random() * 14,
    vx: (Math.random() - 0.5) * 0.5,
    vy: (Math.random() - 0.5) * 0.5,
    phase: Math.random() * Math.PI * 2,
    hue: 120 + Math.random() * 60
  });
}

// Ground particles (little dots like sand)
const particles = [];
for (let i = 0; i < 40; i++) {
  particles.push({
    x: Math.random() * 600,
    y: 300 + Math.random() * 60,
    r: 1 + Math.random() * 2,
    color: `hsl(${30 + Math.random() * 20}, ${30 + Math.random() * 20}%, ${20 + Math.random() * 15}%)`
  });
}

function lerp(a, b, t) { return a + (b - a) * t; }

function drawFrame(time) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Ground
  ctx.fillStyle = '#1a1512';
  ctx.beginPath();
  ctx.moveTo(0, 320);
  ctx.quadraticCurveTo(150, 300, 300, 310);
  ctx.quadraticCurveTo(450, 320, 600, 305);
  ctx.lineTo(600, 360);
  ctx.lineTo(0, 360);
  ctx.fill();

  // Ground particles
  for (const p of particles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw blobs
  const speed = lerp(0.2, 1.5, state.energy);
  const sizeScale = lerp(0.4, 1.6, state.size);
  const happy = state.happiness;

  for (const b of blobs) {
    // Movement
    b.x += b.vx * speed;
    b.y += b.vy * speed;
    b.phase += 0.02 * speed;

    // Bounce off walls
    if (b.x < 30 || b.x > 570) b.vx *= -1;
    if (b.y < 30 || b.y > 290) b.vy *= -1;
    b.x = Math.max(30, Math.min(570, b.x));
    b.y = Math.max(30, Math.min(290, b.y));

    // Gentle drift
    b.vx += (Math.random() - 0.5) * 0.04;
    b.vy += (Math.random() - 0.5) * 0.04;
    b.vx *= 0.99;
    b.vy *= 0.99;

    const r = b.baseR * sizeScale;
    const wobble = Math.sin(b.phase) * r * 0.15;

    // Color shifts with happiness
    const hue = lerp(0, b.hue, happy);
    const sat = lerp(10, 60, happy);
    const lit = lerp(25, 55, happy);

    // Body
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${lit}%)`;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, r + wobble, r - wobble * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    const eyeSpread = r * 0.35;
    const eyeR = Math.max(1.5, r * 0.12);
    const eyeY = b.y - r * 0.1;

    // Sad blobs close their eyes
    if (happy > 0.3) {
      ctx.fillStyle = '#0a0a1a';
      ctx.beginPath();
      ctx.arc(b.x - eyeSpread, eyeY, eyeR, 0, Math.PI * 2);
      ctx.arc(b.x + eyeSpread, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Closed eyes (lines)
      ctx.strokeStyle = '#0a0a1a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(b.x - eyeSpread - eyeR, eyeY);
      ctx.lineTo(b.x - eyeSpread + eyeR, eyeY);
      ctx.moveTo(b.x + eyeSpread - eyeR, eyeY);
      ctx.lineTo(b.x + eyeSpread + eyeR, eyeY);
      ctx.stroke();
    }
  }

  requestAnimationFrame(drawFrame);
}

requestAnimationFrame(drawFrame);

// Send message to AI
async function sendMessage() {
  const text = userInput.value.trim();
  if (!text) return;

  userInput.value = '';
  statusText.textContent = 'the blobs are listening...';

  const prompt = `You are the caretaker AI for a terrarium of small blob creatures. The user just said: "${text}"

Analyze the emotional tone of what they said. Are they being kind, encouraging, loving, playful? Or are they being mean, cruel, dismissive, or negative?

Respond ONLY with a JSON object, no other text, no markdown, no backticks:
{"happiness": 0.0 to 1.0, "energy": 0.0 to 1.0, "size": 0.0 to 1.0, "status": "a short description of how the blobs feel now"}

If the user is kind and loving, set happiness, energy, and size high (0.7-1.0).
If the user is mean or cruel, set them low (0.1-0.3).
If neutral, keep them moderate (0.4-0.6).`;

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });
    const data = await res.json();

    // Try to parse JSON from the response
    let parsed;
    try {
      // Strip markdown backticks if present
      const clean = data.text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsed = JSON.parse(clean);
    } catch (e) {
      parsed = null;
    }

    if (parsed) {
      // Smoothly transition to new values
      const targetH = Math.max(0, Math.min(1, parsed.happiness || 0.5));
      const targetE = Math.max(0, Math.min(1, parsed.energy || 0.5));
      const targetS = Math.max(0, Math.min(1, parsed.size || 0.5));

      // Animate transition
      const steps = 30;
      let step = 0;
      const startH = state.happiness, startE = state.energy, startS = state.size;

      const interval = setInterval(() => {
        step++;
        const t = step / steps;
        state.happiness = lerp(startH, targetH, t);
        state.energy = lerp(startE, targetE, t);
        state.size = lerp(startS, targetS, t);
        if (step >= steps) clearInterval(interval);
      }, 50);

      statusText.textContent = parsed.status || 'the blobs are reacting...';
    } else {
      statusText.textContent = 'the blobs seem confused.';
    }
  } catch (err) {
    statusText.textContent = 'something went wrong. the blobs are nervous.';
  }
}

sendBtn.addEventListener('click', sendMessage);
userInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') sendMessage();
});
