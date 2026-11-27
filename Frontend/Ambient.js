// A soft, slow-moving ambient layer used across every page for visual
// continuity -- small gold motes drifting and twinkling like dust catching
// lamplight (or, per the brief, "stars in the sky"), plus a couple of large
// soft glow blobs drifting behind everything. Each page passes a different
// variant so the app doesn't feel like the exact same wallpaper pasted
// three times.

const AMBIENT_VARIANTS = {
  // Home: the most "alive" page -- browsing energy, warm mixed glow.
  library: {
    blobColors: ["rgba(201,162,39,0.35)", "rgba(122,59,46,0.30)", "rgba(201,162,39,0.20)"],
    blobAnims: ["blobDriftA 42s ease-in-out infinite", "blobDriftB 55s ease-in-out infinite", "blobDriftC 48s ease-in-out infinite"],
    moteCount: 32,
    moteDuration: [18, 30],
    moteOpacity: 0.55,
  },
  // Dashboard: calmer, more settled -- gold only, slower.
  shelf: {
    blobColors: ["rgba(201,162,39,0.28)", "rgba(201,162,39,0.16)"],
    blobAnims: ["blobDriftA 60s ease-in-out infinite", "blobDriftC 70s ease-in-out infinite"],
    moteCount: 20,
    moteDuration: [26, 40],
    moteOpacity: 0.45,
  },
  // Reader: the reading-light overlay already carries the warm mood here,
  // so ambient stays minimal -- just a few slow motes, no competing blobs.
  reading: {
    blobColors: ["rgba(201,162,39,0.12)"],
    blobAnims: ["blobDriftA 80s ease-in-out infinite"],
    moteCount: 12,
    moteDuration: [30, 46],
    moteOpacity: 0.35,
  },
};

function initAmbient(variantName) {
  const variant = AMBIENT_VARIANTS[variantName] || AMBIENT_VARIANTS.library;
  const layer = document.createElement("div");
  layer.className = "ambient-layer";

  // Cursor movement effect
  document.addEventListener("mousemove", (e) => {
    const x = (e.clientX / window.innerWidth - 0.5) * 20;
    const y = (e.clientY / window.innerHeight - 0.5) * 20;
    layer.style.transform = `translate(${x}px, ${y}px)`;
  });

  variant.blobColors.forEach((color, i) => {
    const blob = document.createElement("div");
    blob.className = "ambient-blob";
    const size = 320 + Math.random() * 180;
    blob.style.width = `${size}px`;
    blob.style.height = `${size}px`;
    blob.style.left = `${10 + Math.random() * 70}%`;
    blob.style.top = `${5 + Math.random() * 70}%`;
    blob.style.background = color;
    blob.style.animation = variant.blobAnims[i % variant.blobAnims.length];
    layer.appendChild(blob);
  });

  for (let i = 0; i < variant.moteCount; i++) {
    const mote = document.createElement("div");
    mote.className = "ambient-mote";
    const [minDur, maxDur] = variant.moteDuration;
    mote.style.left = `${Math.random() * 100}%`;
    mote.style.setProperty("--mote-size", `${1.5 + Math.random() * 2.5}px`);
    mote.style.setProperty("--mote-duration", `${minDur + Math.random() * (maxDur - minDur)}s`);
    mote.style.setProperty("--mote-delay", `${-Math.random() * maxDur}s`);
    mote.style.setProperty("--mote-drift-x", `${(Math.random() - 0.5) * 40}px`);
    mote.style.setProperty("--mote-opacity", variant.moteOpacity);
    layer.appendChild(mote);
  }

  document.body.appendChild(layer);
}