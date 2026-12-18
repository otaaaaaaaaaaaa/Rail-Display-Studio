import { useEffect, useRef } from "react";
import type { Project } from "./types";

type DisplayProps = { project: Project; compact?: boolean };

export default function Display({ project, compact = false }: DisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const width = project.kind === "departure" ? 900 : 800;
    const height = project.kind === "departure" ? 360 : project.kind === "lcd" ? 450 : 230;
    canvas.width = width;
    canvas.height = height;

    let frame = 0;
    let lastTime = 0;
    let scrollOffset = 0;
    let animationId = 0;

    const drawLed = (now: number, delta: number) => {
      const dot = Math.max(2, project.dotSize);
      const left = 25;
      const right = width - 25;
      const top = 20;
      const bottom = height - 20;
      const columns = Math.max(24, Math.min(200, project.dotColumns || 112));
      const rows = Math.max(8, Math.min(60, project.dotRows || 27));
      const pitchX = (right - left) / columns;
      const pitchY = (bottom - top) / rows;
      const radius = Math.max(1.05, Math.min(pitchX, pitchY) * Math.min(.47, dot / 8));
      const startX = left + pitchX / 2;
      const startY = top + pitchY / 2;

      ctx.fillStyle = project.background;
      ctx.fillRect(0, 0, width, height);

      // Dark panel bezel and subtle reflective edge.
      const bezel = ctx.createLinearGradient(0, 0, 0, height);
      bezel.addColorStop(0, "rgba(255,255,255,.075)");
      bezel.addColorStop(.08, "rgba(255,255,255,.012)");
      bezel.addColorStop(.92, "rgba(0,0,0,.02)");
      bezel.addColorStop(1, "rgba(255,255,255,.045)");
      ctx.fillStyle = bezel;
      ctx.fillRect(8, 8, width - 16, height - 16);
      ctx.strokeStyle = "rgba(255,255,255,.10)";
      ctx.lineWidth = 1;
      ctx.strokeRect(8.5, 8.5, width - 17, height - 17);

      const textCanvas = document.createElement("canvas");
      textCanvas.width = width;
      textCanvas.height = height;
      const textCtx = textCanvas.getContext("2d", { willReadFrequently: true });
      if (!textCtx) return;

      const mainText = [project.service, project.destination].filter(Boolean).join("　");
      const secondaryText = project.secondaryText || "";
      const trackedWidth = (value: string) => {
        let total = 0;
        for (const char of Array.from(value)) total += textCtx.measureText(char).width + (project.letterSpacing || 0);
        return Math.max(0, total - (value.length ? (project.letterSpacing || 0) : 0));
      };
      const fillTracked = (value: string, x: number, y: number) => {
        let cursor = x;
        for (const char of Array.from(value)) {
          textCtx.fillText(char, cursor, y);
          cursor += textCtx.measureText(char).width + (project.letterSpacing || 0);
        }
      };
      const mainFont = Math.floor(height * .35 * Math.max(.5, Math.min(1.5, (project.textScale || 100) / 100)));
      textCtx.font = `700 ${mainFont}px "Noto Sans JP", sans-serif`;
      textCtx.textBaseline = "middle";
      const textWidth = trackedWidth(mainText);
      const availableWidth = width - 72;
      const shouldScroll = textWidth > availableWidth;
      const cycle = textWidth + availableWidth * .28;
      const speed = project.scrollSpeed * 1.35;
      if (shouldScroll && project.scrollSpeed > 0) scrollOffset = (scrollOffset + delta * speed / 1000) % cycle;
      else scrollOffset = 0;

      const offsetX = (project.textOffsetX || 0) * width / 100;
      const baseX = (shouldScroll ? width - scrollOffset : (width - textWidth) / 2) + offsetX;
      const baseline = (project.showEnglish ? height * .40 : height * .48) + (project.textOffsetY || 0) * height / 100;
      const secondBaseline = baseline + mainFont * Math.max(.65, Math.min(2, project.lineSpacing || 1.25));

      // A faint delayed copy creates the characteristic LED afterimage.
      if (shouldScroll && project.scrollSpeed > 0) {
        textCtx.globalAlpha = .20;
        textCtx.fillStyle = project.color;
        fillTracked(mainText, baseX - speed * .075, baseline);
        textCtx.globalAlpha = 1;
      }
      textCtx.fillStyle = project.color;
      fillTracked(mainText, baseX, baseline);
      if (shouldScroll) {
        fillTracked(mainText, baseX + cycle, baseline);
      }

      if (secondaryText) {
        textCtx.font = `700 ${Math.floor(mainFont * .72)}px "Noto Sans JP", sans-serif`;
        textCtx.fillStyle = project.color;
        textCtx.textBaseline = "middle";
        const secondWidth = trackedWidth(secondaryText);
        fillTracked(secondaryText, Math.max(0, (width - secondWidth) / 2 + offsetX), secondBaseline);
      }

      if (project.showEnglish) {
        const english = `${project.service === "快速" ? "RAPID" : project.service === "普通" ? "LOCAL" : project.service.toUpperCase()}   ${project.destination.toUpperCase()}`;
        textCtx.font = `600 ${Math.floor(height * .105)}px "DM Mono", sans-serif`;
        textCtx.textAlign = "center";
        textCtx.fillStyle = project.accent;
        textCtx.fillText(english, width / 2, height * .80);
        textCtx.textAlign = "left";
      }

      const pixels = textCtx.getImageData(0, 0, width, height).data;
      const color = (hex: string) => {
        const value = hex.replace("#", "");
        const full = value.length === 3 ? value.split("").map(c => c + c).join("") : value;
        return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
      };
      const mainRGB = color(project.color);
      const accentRGB = color(project.accent);
      const glowRadius = compact ? 4 : 7;

      // Unlit dots remain visible, while lit dots are sampled from the glyph mask.
      ctx.fillStyle = "rgba(255,255,255,.055)";
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const x = startX + col * pitchX;
          const y = startY + row * pitchY;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const x = startX + col * pitchX;
          const y = startY + row * pitchY;
          const sx = Math.max(0, Math.min(width - 1, Math.round(x)));
          const sy = Math.max(0, Math.min(height - 1, Math.round(y)));
          const alpha = pixels[(sy * width + sx) * 4 + 3] / 255;
          if (alpha < .12) continue;
          const isAccent = project.showEnglish && y > height * .68;
          const rgb = isAccent ? accentRGB : mainRGB;
          const intensity = Math.min(1, alpha * 1.35);
          ctx.beginPath();
          ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${.16 + intensity * .84})`;
          ctx.shadowColor = project.color;
          ctx.shadowBlur = glowRadius * intensity;
          ctx.arc(x, y, radius * (.72 + intensity * .28), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;

      // A soft warm bloom makes the panel feel emissive without obscuring the dots.
      const bloom = ctx.createRadialGradient(width / 2, height / 2, 10, width / 2, height / 2, width * .55);
      bloom.addColorStop(0, "rgba(255,150,50,.035)");
      bloom.addColorStop(1, "rgba(255,150,50,0)");
      ctx.fillStyle = bloom;
      ctx.fillRect(0, 0, width, height);
    };

    const drawLcd = () => {
      ctx.fillStyle = "#e9eef2";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#142d49";
      ctx.fillRect(0, 0, width, 76);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 29px 'Noto Sans JP', sans-serif";
      ctx.fillText(project.line, 28, 34);
      ctx.font = "500 15px sans-serif";
      ctx.fillStyle = "#d9e7f3";
      ctx.fillText("NEXT STATION / 次の停車駅", 30, 59);

      ctx.fillStyle = "#263b50";
      ctx.font = "600 20px 'Noto Sans JP', sans-serif";
      ctx.fillText("次は", 34, 125);
      ctx.fillStyle = "#122b46";
      ctx.font = "700 59px 'Noto Sans JP', sans-serif";
      ctx.fillText(project.nextStation, 32, 205);
      ctx.fillStyle = "#536a7e";
      ctx.font = "500 23px sans-serif";
      ctx.fillText(project.nextEnglish, 36, 245);

      const lineY = 316;
      ctx.strokeStyle = "#2b75a9";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(56, lineY);
      ctx.lineTo(width - 56, lineY);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(56, lineY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b75a9";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = "#2b75a9";
      ctx.beginPath();
      ctx.arc(width - 56, lineY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#263b50";
      ctx.font = "600 20px 'Noto Sans JP', sans-serif";
      ctx.fillText(`まもなく ${project.nextStation} に到着します`, 32, 393);

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, height - 36, width, 36);
      ctx.fillStyle = "#617488";
      ctx.font = "500 14px sans-serif";
      ctx.fillText("ご乗車ありがとうございます", 32, height - 13);
    };

    const drawDeparture = () => {
      ctx.fillStyle = "#090d12";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#1b2937";
      ctx.fillRect(0, 0, width, 70);
      ctx.fillStyle = "#f3f6f9";
      ctx.font = "700 27px 'Noto Sans JP', sans-serif";
      ctx.fillText("発車案内", 25, 45);
      ctx.font = "500 15px sans-serif";
      ctx.fillStyle = "#aebdca";
      ctx.fillText(project.line, width - 170, 44);

      ctx.font = "600 19px 'Noto Sans JP', sans-serif";
      ctx.fillStyle = "#aab8c5";
      ctx.fillText("時刻", 34, 111);
      ctx.fillText("番線", 180, 111);
      ctx.fillText("種別", 305, 111);
      ctx.fillText("行先", 500, 111);
      ctx.strokeStyle = "#3a4a59";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(20, 130);
      ctx.lineTo(width - 20, 130);
      ctx.stroke();

      const rows = [
        { time: project.time, platform: project.platform, service: project.service, destination: project.destination },
        { time: "15:56", platform: "2", service: "各駅停車", destination: "高尾" },
        { time: "16:08", platform: "1", service: "特急", destination: "甲府" }
      ];
      rows.forEach((row, index) => {
        const y = 190 + index * 78;
        ctx.font = "700 35px 'DM Mono', sans-serif";
        ctx.fillStyle = index === 0 ? project.color : "#edf2f6";
        ctx.fillText(row.time, 34, y);
        ctx.font = "700 31px 'DM Mono', sans-serif";
        ctx.fillText(row.platform, 190, y);
        ctx.font = "600 28px 'Noto Sans JP', sans-serif";
        ctx.fillText(row.service, 305, y);
        ctx.fillText(row.destination, 500, y);
        if (index < 2) {
          ctx.strokeStyle = "rgba(255,255,255,.10)";
          ctx.beginPath();
          ctx.moveTo(20, y + 31);
          ctx.lineTo(width - 20, y + 31);
          ctx.stroke();
        }
      });
      ctx.fillStyle = "#d8e0e7";
      ctx.font = "500 14px sans-serif";
      ctx.fillText("列車の発車時刻は変更になる場合があります", 25, height - 14);
    };

    const draw = (now: number) => {
      const delta = lastTime ? Math.min(50, now - lastTime) : 0;
      lastTime = now;
      if (project.kind === "led") drawLed(now, delta);
      else if (project.kind === "lcd") drawLcd();
      else drawDeparture();
      frame++;
      animationId = window.requestAnimationFrame(draw);
    };

    animationId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(animationId);
  }, [project, compact]);

  return <canvas ref={canvasRef} className={`display-canvas ${project.kind === "led" ? "led-canvas" : ""}`} aria-label="表示器プレビュー" />;
}