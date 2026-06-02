export function triggerSnowBurst(event, count = 12) {
  const container = document.body;
  const originX = event?.clientX ?? window.innerWidth / 2;
  const originY = event?.clientY ?? window.innerHeight / 2;

  for (let i = 0; i < count; i += 1) {
    const flake = document.createElement("span");
    flake.className = "snow-burst";
    flake.textContent = "❄";
    flake.style.left = `${originX + (Math.random() * 60 - 30)}px`;
    flake.style.top = `${originY + (Math.random() * 20 - 10)}px`;
    flake.style.animationDuration = `${0.8 + Math.random() * 1.2}s`;
    container.appendChild(flake);
    setTimeout(() => flake.remove(), 1800);
  }
}
