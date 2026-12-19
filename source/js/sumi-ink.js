// Each contact is [startMs, [x, y, width, 0], [x, y, width, durationMs], ...].
// Use canvas backing-store coordinates. Pass monotonically increasing times.
const smooth = x => x*x*(3-2*x);
// Interpolate each contact separately. No paper, masks or rectangular image layers.
export function prepareInk(canvas, contacts) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#fff' : '#000';
  const samples = [];
  for (const [start, ...knots] of contacts) {
    let time = start;
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i-1], b = knots[i], prev = knots[i-2] || a, next = knots[i+1] || b;
      const count = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]) * 1.6);
      for (let j = 1; j <= count; j++) {
        const u = j/count, v = 1-u;
        const axis = k => a[k] + (b[k]-a[k])*smooth(u)
          + .42*u*v*((b[k]-prev[k])*v - (next[k]-a[k])*u);
        const width = a[2] + (b[2]-a[2])*smooth(u);
        samples.push([time + b[3]*u, axis(0), axis(1), width]);
      }
      time += b[3];
    }
  }

  // Deposit translucent dabs in order. A later crossing adds ink to the earlier mark.
  let cursor = 0;
  return t => {
    while (cursor < samples.length && samples[cursor][0] <= t) {
      const [,x,y,width] = samples[cursor++];
      ctx.globalAlpha = 1 - Math.exp(-2.1 / Math.max(5,width));
      ctx.beginPath();
      ctx.ellipse(x,y,width*.59,width*.47,-.85,0,2*Math.PI);
      ctx.fill();
    }
  };
}
