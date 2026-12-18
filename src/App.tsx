import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Copy, FilePlus2, FolderOpen, Maximize, Monitor, Plus, RadioTower, Save, Trash2, TrainFront, X } from "lucide-react";
import Display from "./Display";
import { deleteProject, getProjects, saveProject } from "./storage";
import { makeProject, type DisplayKind, type Project } from "./types";

const templates: {name:string;kind:DisplayKind;service:string;destination:string;line:string;color:string}[] = [
  {name:"オレンジLED・快速",kind:"led",service:"快速",destination:"東京",line:"中央線",color:"#ff9d32"},
  {name:"グリーンLED・普通",kind:"led",service:"普通",destination:"品川",line:"東海道線",color:"#63d471"},
  {name:"車内LCD・次駅案内",kind:"lcd",service:"",destination:"",line:"山手線",color:"#ff9d32"},
  {name:"駅の発車標",kind:"departure",service:"快速",destination:"東京",line:"中央線",color:"#ff9d32"}
];

export default function App() {
  const [project,setProject] = useState<Project>(()=>makeProject());
  const [projects,setProjects] = useState<Project[]>([]);
  const [tab,setTab] = useState<"edit"|"library">("edit");
  const [saved,setSaved] = useState(true);
  const [message,setMessage] = useState("");
  const importRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(()=>{ getProjects().then(setProjects).catch(()=>setMessage("このブラウザでは端末内保存を利用できません。")); },[]);
  useEffect(()=>{
    setSaved(false);
    window.clearTimeout(timer.current);
    timer.current=window.setTimeout(async()=>{try{await saveProject(project);setProjects(await getProjects());setSaved(true);}catch{setMessage("自動保存に失敗しました。JSONに書き出してください。");}},500);
    return ()=>window.clearTimeout(timer.current);
  },[project]);
  const update = (patch: Partial<Project>)=>setProject(p=>({...p,...patch}));
  const create = (kind:DisplayKind="led")=>{const p=makeProject(kind);setProject(p);setTab("edit");};
  const applyTemplate = (t:typeof templates[number])=>{const p={...makeProject(t.kind),name:t.name,service:t.service,destination:t.destination,line:t.line,color:t.color};setProject(p);setTab("edit");};
  const exportJSON = ()=>{
    const blob=new Blob([JSON.stringify({format:"rail-display-studio",version:1,project},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`${project.name.replace(/[^\\p{L}\\p{N}_-]/gu,"_")||"display"}.json`;a.click();URL.revokeObjectURL(url);
  };
  const importJSON = async(file?:File)=>{
    if(!file)return;
    try{const data=JSON.parse(await file.text());const p=data.project??data;if(!p.kind||!["led","lcd","departure"].includes(p.kind)||typeof p.destination!=="string")throw new Error("invalid");setProject({...makeProject(p.kind),...p,id:crypto.randomUUID()});setTab("edit");setMessage("ファイルを読み込みました。");}
    catch{setMessage("このJSONファイルは読み込めませんでした。");}
    if(importRef.current)importRef.current.value="";
  };
  const duplicate = async(p:Project)=>{const copy={...p,id:crypto.randomUUID(),name:p.name+" のコピー"};await saveProject(copy);setProjects(await getProjects());setProject(copy);setTab("edit");};
  const remove = async(id:string)=>{if(!confirm("この作品を削除しますか？"))return;await deleteProject(id);setProjects(await getProjects());};
  const fullscreen = async()=>{const el=document.querySelector(".display-stage");if(!document.fullscreenElement)await el?.requestFullscreen?.();else await document.exitFullscreen();};
  const title = useMemo(()=>project.kind==="led"?"ドットマトリクスLED":project.kind==="lcd"?"車内LCD":"駅の発車標",[project.kind]);
  return <main className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark"><TrainFront size={20}/></div><div><strong>Rail Display Studio</strong><small>RAILWAY DISPLAY SIMULATOR</small></div></div><div className="save-state"><span className={saved?"status-dot":"status-dot pending"}></span>{saved?"端末に保存済み":"保存中…"}</div></header>
    <nav className="tabs"><button className={tab==="edit"?"active":""} onClick={()=>setTab("edit")}><Monitor size={16}/> エディター</button><button className={tab==="library"?"active":""} onClick={()=>{setTab("library");getProjects().then(setProjects);}}><FolderOpen size={16}/> マイ作品 <span className="count">{projects.length}</span></button></nav>
    {message&&<div className="notice" onClick={()=>setMessage("")}>{message}<X size={14}/></div>}
    {tab==="edit"? <div className="workspace">
      <section className="preview-column">
        <div className="section-heading"><div><span className="eyebrow">LIVE PREVIEW</span><h1>表示プレビュー</h1></div><span className="type-chip">{title}</span></div>
        <div className="display-stage"><Display project={project}/><button className="fullscreen-button" onClick={fullscreen} aria-label="全画面表示"><Maximize size={17}/></button></div>
        <div className="preview-foot"><span><span className="live-dot"></span> LIVE RENDER</span><span>{project.kind==="led"?"DOT MATRIX":project.kind==="lcd"?"LCD PANEL":"DEPARTURE BOARD"}</span></div>
        <div className="template-section"><div className="section-heading compact-heading"><div><span className="eyebrow">QUICK START</span><h2>テンプレート</h2></div></div><div className="template-grid">{templates.map(t=><button key={t.name} className="template-card" onClick={()=>applyTemplate(t)}><span className="template-icon"><RadioTower size={18}/></span><span>{t.name}</span></button>)}</div></div>
      </section>
      <aside className="editor-panel">
        <div className="panel-heading"><div><span className="eyebrow">CUSTOMIZE</span><h2>表示を編集</h2></div><button className="icon-button" onClick={()=>create(project.kind)} title="新規作成"><FilePlus2 size={18}/></button></div>
        <label className="field"><span>作品名</span><input value={project.name} onChange={e=>update({name:e.target.value})}/></label>
        <div className="field"><span>表示器の種類</span><div className="segmented">{([{id:"led",label:"LED"},{id:"lcd",label:"LCD"},{id:"departure",label:"発車標"}] as const).map(x=><button key={x.id} className={project.kind===x.id?"selected":""} onClick={()=>update({kind:x.id})}>{x.label}</button>)}</div></div>
        {project.kind!=="departure"&&<label className="field"><span>種別</span><input value={project.service} onChange={e=>update({service:e.target.value})} placeholder="快速"/></label>}
        {project.kind!=="lcd"&&<label className="field"><span>行先</span><input value={project.destination} onChange={e=>update({destination:e.target.value})} placeholder="東京"/></label>}
        <label className="field"><span>路線名</span><input value={project.line} onChange={e=>update({line:e.target.value})}/></label>
        {project.kind==="lcd"&&<><label className="field"><span>次の駅</span><input value={project.nextStation} onChange={e=>update({nextStation:e.target.value})}/></label><label className="field"><span>駅名（英語）</span><input value={project.nextEnglish} onChange={e=>update({nextEnglish:e.target.value})}/></label></>}
        {project.kind==="departure"&&<div className="two-fields"><label className="field"><span>発車時刻</span><input value={project.time} onChange={e=>update({time:e.target.value})}/></label><label className="field"><span>番線</span><input value={project.platform} onChange={e=>update({platform:e.target.value})}/></label></div>}
        <div className="divider"/>
        <div className="section-label">表示設定</div>
        <div className="two-fields"><label className="field"><span>文字色</span><div className="color-input"><input type="color" value={project.color} onChange={e=>update({color:e.target.value})}/><code>{project.color}</code></div></label><label className="field"><span>アクセント色</span><div className="color-input"><input type="color" value={project.accent} onChange={e=>update({accent:e.target.value})}/><code>{project.accent}</code></div></label></div>
        <label className="field"><span>背景色</span><div className="color-input"><input type="color" value={project.background} onChange={e=>update({background:e.target.value})}/><code>{project.background}</code></div></label>
        {project.kind==="led"&&<><label className="field"><span>スクロール速度 <b>{project.scrollSpeed}</b></span><input type="range" min="0" max="100" value={project.scrollSpeed} onChange={e=>update({scrollSpeed:Number(e.target.value)})}/></label><label className="field"><span>ドットサイズ <b>{project.dotSize}</b></span><input type="range" min="2" max="8" value={project.dotSize} onChange={e=>update({dotSize:Number(e.target.value)})}/></label>
          <label className="field"><span>横ドット数 <b>{project.dotColumns}</b></span><input type="range" min="32" max="160" step="1" value={project.dotColumns} onChange={e=>update({dotColumns:Number(e.target.value)})}/></label>
          <label className="field"><span>縦ドット数 <b>{project.dotRows}</b></span><input type="range" min="8" max="48" step="1" value={project.dotRows} onChange={e=>update({dotRows:Number(e.target.value)})}/></label>
          <label className="field"><span>文字サイズ <b>{project.textScale}%</b></span><input type="range" min="50" max="150" step="5" value={project.textScale} onChange={e=>update({textScale:Number(e.target.value)})}/></label>
          <label className="field"><span>文字間隔 <b>{project.letterSpacing}px</b></span><input type="range" min="-3" max="12" step="0.5" value={project.letterSpacing} onChange={e=>update({letterSpacing:Number(e.target.value)})}/></label>
          <label className="field"><span>文字の左右位置 <b>{project.textOffsetX}</b></span><input type="range" min="-25" max="25" step="1" value={project.textOffsetX} onChange={e=>update({textOffsetX:Number(e.target.value)})}/></label>
          <label className="field"><span>2行目の表示</span><input value={project.secondaryText} onChange={e=>update({secondaryText:e.target.value})} placeholder="例：FOR SHINJUKU / 新宿方面"/></label>
          <label className="field"><span>行間 <b>{project.lineSpacing.toFixed(2)}</b></span><input type="range" min="0.65" max="2" step="0.05" value={project.lineSpacing} onChange={e=>update({lineSpacing:Number(e.target.value)})}/></label>
          <label className="field"><span>文字の上下位置 <b>{project.textOffsetY}</b></span><input type="range" min="-20" max="20" step="1" value={project.textOffsetY} onChange={e=>update({textOffsetY:Number(e.target.value)})}/></label></>}
        <label className="check-field"><input type="checkbox" checked={project.showEnglish} onChange={e=>update({showEnglish:e.target.checked})}/> 英語表示を有効にする</label>
        <div className="action-grid"><button className="primary-button" onClick={exportJSON}><ArrowDownToLine size={17}/> JSON書き出し</button><button className="secondary-button" onClick={()=>importRef.current?.click()}><ArrowUpFromLine size={17}/> 読み込み</button><input ref={importRef} type="file" accept=".json,application/json" hidden onChange={e=>importJSON(e.target.files?.[0])}/></div>
        <p className="helper-text"><Save size={13}/> 編集内容はこの端末に自動保存されます。</p>
      </aside>
    </div>:<section className="library-view"><div className="section-heading"><div><span className="eyebrow">LOCAL PROJECTS</span><h1>マイ作品</h1><p>このブラウザ内に保存されている作品です。</p></div><button className="primary-button" onClick={()=>{create();}}><Plus size={17}/> 新規作成</button></div>
      {projects.length===0?<div className="empty-state"><FolderOpen size={34}/><h3>まだ作品がありません</h3><p>エディターで作成すると、ここに自動保存されます。</p><button className="primary-button" onClick={()=>setTab("edit")}>作品を作る</button></div>:<div className="project-grid">{projects.map(p=><article className="project-card" key={p.id}><div className="mini-display"><Display project={p} compact/></div><div className="project-card-body"><div><strong>{p.name}</strong><small>{p.kind.toUpperCase()} ・ {new Date(p.updatedAt).toLocaleString("ja-JP")}</small></div><div className="card-actions"><button onClick={()=>{setProject(p);setTab("edit");}} className="secondary-button">開く</button><button onClick={()=>duplicate(p)} title="複製"><Copy size={16}/></button><button onClick={()=>remove(p.id)} title="削除"><Trash2 size={16}/></button></div></div></article>)}</div>}
    </section>}
    <footer><span>RAIL DISPLAY STUDIO <b>0.1.0</b></span><span>作品データは端末内に保存されます</span></footer>
  </main>;
}