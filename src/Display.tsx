import { useEffect, useRef } from "react";
import type { Project } from "./types";

export default function Display({ project, compact = false }: { project: Project; compact?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0, offset = 0, last = 0;
    const w = project.kind === "departure" ? 900 : 800;
    const h = project.kind === "departure" ? 360 : project.kind === "lcd" ? 450 : 230;
    canvas.width = w; canvas.height = h;
    const draw = (now: number) => {
      const dt = Math.min(50, now - (last || now)); last = now;
      ctx.fillStyle = project.background; ctx.fillRect(0,0,w,h);
      if (project.kind === "led") {
        const step = Math.max(7, project.dotSize * 2.15);
        ctx.fillStyle = "rgba(255,255,255,.035)";
        for (let x=step/2; x<w; x+=step) for (let y=step/2; y<h; y+=step) {
          ctx.beginPath(); ctx.arc(x,y,Math.max(1,project.dotSize*.18),0,Math.PI*2); ctx.fill();
        }
        ctx.save(); ctx.beginPath(); ctx.rect(12,12,w-24,h-24); ctx.clip();
        ctx.font = `bold ${Math.floor(h*.36)}px "Noto Sans JP", sans-serif`;
        ctx.textBaseline = "middle"; ctx.fillStyle = project.color;
        const label = `${project.service} ${project.destination}`;
        const tw = ctx.measureText(label).width;
        const x = tw > w-40 ? w-offset%(tw+w) : (w-tw)/2;
        ctx.shadowColor = project.color; ctx.shadowBlur = compact ? 8 : 15;
        ctx.fillText(label,x,h*.48);
        ctx.restore();
        if (project.showEnglish) {
          ctx.font = `600 ${Math.floor(h*.105)}px sans-serif`; ctx.textAlign="center";
          ctx.fillStyle=project.accent; ctx.fillText(`${project.service === "快速" ? "RAPID" : "LOCAL"}  ${project.destination.toUpperCase()}`,w/2,h*.83);
          ctx.textAlign="left";
        }
        offset += dt * project.scrollSpeed / 1000;
      } else if (project.kind === "lcd") {
        ctx.fillStyle = "#f4f6f8"; ctx.fillRect(0,0,w,h);
        ctx.fillStyle = "#162c49"; ctx.fillRect(0,0,w,70);
        ctx.font="bold 32px sans-serif"; ctx.fillStyle="#fff"; ctx.fillText(`${project.line}　${project.service}`,28,47);
        ctx.fillStyle="#24364b"; ctx.font="bold 22px sans-serif"; ctx.fillText("次は",32,125);
        ctx.font="bold 58px sans-serif"; ctx.fillText(project.nextStation,32,205);
        ctx.font="24px sans-serif"; ctx.fillStyle="#52657a"; ctx.fillText(project.nextEnglish,34,246);
        ctx.strokeStyle="#1f6fb2"; ctx.lineWidth=8; ctx.beginPath(); ctx.moveTo(55,310); ctx.lineTo(w-55,310); ctx.stroke();
        ctx.fillStyle="#1f6fb2"; ctx.beginPath(); ctx.arc(55,310,15,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(w-55,310,15,0,Math.PI*2); ctx.fill();
        ctx.font="bold 21px sans-serif"; ctx.fillStyle="#24364b"; ctx.fillText("まもなく " + project.nextStation + " に到着します",32,390);
      } else {
        ctx.fillStyle="#0b0d10"; ctx.fillRect(0,0,w,h);
        ctx.fillStyle="#19232e"; ctx.fillRect(0,0,w,70);
        ctx.font="bold 28px sans-serif"; ctx.fillStyle="#fff"; ctx.fillText("発車案内",24,46);
        ctx.font="bold 21px sans-serif"; ctx.fillStyle="#b8c5d2";
        ctx.fillText("時刻",35,112); ctx.fillText("番線",170,112); ctx.fillText("種別",300,112); ctx.fillText("行先",480,112);
        ctx.strokeStyle="#46515d"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(20,130); ctx.lineTo(w-20,130); ctx.stroke();
        const rows = [{t:project.time,p:project.platform,s:project.service,d:project.destination},{t:"15:56",p:"2",s:"各駅停車",d:"高尾"},{t:"16:08",p:"1",s:"特急",d:"甲府"}];
        rows.forEach((r,i)=>{const y=190+i*78;ctx.font="bold 36px sans-serif";ctx.fillStyle=i===0?project.color:"#f4f6f8";ctx.fillText(r.t,35,y);ctx.fillText(r.p,180,y);ctx.fillText(r.s,300,y);ctx.fillText(r.d,480,y);});
      }
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [project, compact]);
  return <canvas ref={canvasRef} className="display-canvas" aria-label="表示器プレビュー" />;
}