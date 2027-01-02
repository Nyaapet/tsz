// 使用相对亮度限制主按钮白字与彩色文字的对比度。
function luminance(rgb: number[]) {
  return rgb.reduce((sum, byte, i) => {
    const x = byte / 255;
    return (
      sum +
      [0.2126, 0.7152, 0.0722][i]! *
        (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}

export function palette(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return {};
  const rgb = hex
    .slice(1)
    .match(/../g)!
    .map((channel) => parseInt(channel, 16));
  function fit(min: number, max: number) {
    const value = luminance(rgb);
    if (value >= min && value <= max) return hex;
    const boundary = value < min ? 255 : 0;
    let start = 0,
      end = 1;
    const mix = (t: number) =>
      rgb.map((v) => Math.round(v * (1 - t) + boundary * t));
    for (let step = 0; step < 12; step++) {
      const mid = (start + end) / 2;
      const brightness = luminance(mix(mid));
      if (boundary === 255 ? brightness < min : brightness > max) start = mid;
      else end = mid;
    }
    return (
      "#" +
      mix(end)
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")
    );
  }
  return {
    "--ny-light-fill": fit(0, 0.177),
    "--ny-dark-fill": fit(0.16, 0.177),
    "--ny-light-ink": fit(0, 0.122),
    "--ny-dark-ink": fit(0.425, 1)
  };
}
