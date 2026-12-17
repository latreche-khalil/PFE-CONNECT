/**
 * Renders an inline SVG chart element to a crisp 2x Retina PNG download with white canvas
 * and an optional editorial title/subtitle header — zero external dependencies.
 */
export function exportSvgToPng(
  svgEl: SVGSVGElement | null,
  filename: string,
  options?: { title?: string; subtitle?: string; scale?: number }
): void {
  if (!svgEl) return;
  const scale = options?.scale ?? 2;
  const rect = svgEl.getBoundingClientRect();
  const vb = svgEl.viewBox?.baseVal;
  const width = Math.max(320, Math.round(vb && vb.width > 0 ? vb.width : rect.width || 600));
  const height = Math.max(180, Math.round(vb && vb.height > 0 ? vb.height : rect.height || 300));

  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  if (!clone.getAttribute('viewBox')) {
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = window.URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    try {
      const padX = 24;
      const headerH = options?.title ? (options.subtitle ? 52 : 34) : 16;
      const padBottom = 18;
      const canvasW = width + padX * 2;
      const canvasH = height + headerH + padBottom;

      const canvas = document.createElement('canvas');
      canvas.width = canvasW * scale;
      canvas.height = canvasH * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.scale(scale, scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvasW, canvasH);

      if (options?.title) {
        ctx.fillStyle = '#21385C';
        ctx.font = '700 15px "Open Sans", "Segoe UI", sans-serif';
        ctx.fillText(options.title, padX, 24);
        if (options.subtitle) {
          ctx.fillStyle = '#475569';
          ctx.font = '500 11.5px "Open Sans", "Segoe UI", sans-serif';
          ctx.fillText(options.subtitle, padX, 42);
        }
      }

      ctx.drawImage(img, padX, headerH, width, height);

      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const dlUrl = window.URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        try {
          a.href = dlUrl;
          a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
          document.body.appendChild(a);
          a.click();
        } finally {
          a.remove();
          window.setTimeout(() => window.URL.revokeObjectURL(dlUrl), 1000);
        }
      }, 'image/png');
    } finally {
      window.URL.revokeObjectURL(svgUrl);
    }
  };
  img.onerror = () => {
    window.URL.revokeObjectURL(svgUrl);
  };
  img.src = svgUrl;
}
