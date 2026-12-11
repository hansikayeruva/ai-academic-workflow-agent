"use client";
import {useEffect,useMemo,useState} from "react";
import type {FormEvent,ReactNode} from "react";
import {addDays,daysBetween,demoTasks,localToday,subjects,validate} from "../lib/planner";
import type {Task,Plan,Subject} from "../lib/planner";

const defaultAvailability=[120,90,120,90,90,60,60];
const KEY="studyflow-demo-v1";
const demoStart="2027-01-04";
const colors:Record<Subject,string>={"Computer Science":"purple","Mathematics":"teal","Engineering":"orange","General Education":"blue","Other":"gray"};
const initials:Record<Subject,string>={"Computer Science":"CS","Mathematics":"MA","Engineering":"EN","General Education":"GE","Other":"OT"};
type View="overview"|"assignments"|"plan"|"availability";
type Draft=Omit<Task,"id"|"completed">;
const fmt=(s:string,opts:Intl.DateTimeFormatOptions={month:"short",day:"numeric"})=>new Intl.DateTimeFormat("en-US",{...opts,timeZone:"UTC"}).format(new Date(s+"T00:00:00Z"));
const duration=(n:number)=>n<60? n+"m":Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":"");
const priority=(n:number)=>n>=4?"High":n===3?"Medium":"Low";
function Icon({name,size=20}:{name:string;size?:number}){
  const paths:Record<string,ReactNode>={
    logo:<><path d="M3 6h6l4 6-4 6H3l4-6zM15 6h6l-4 6 4 6h-6l-4-6z" fill="currentColor" stroke="none"/></>,
    grid:<><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    list:<><rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 9l1 1 2-2m-3 6 1 1 2-2m3-4h3m-3 5h3"/></>,
    calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4M17 3v4M8 14h2m4 0h2m-8 3h2"/></>,
    clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    settings:<><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="17" r="2" fill="currentColor"/></>,
    plus:<path d="M12 5v14M5 12h14"/>, check:<path d="m5 12 4 4L19 6"/>,
    chevronL:<path d="m15 6-6 6 6 6"/>,chevronR:<path d="m9 6 6 6-6 6"/>,
    refresh:<><path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/></>,
    alert:<><path d="m12 3 10 18H2z"/><path d="M12 9v4m0 4h.01"/></>,
    spark:<><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/><path d="M20 2v4m-2-2h4"/></>,
    close:<path d="m6 6 12 12M18 6 6 18"/>,
    edit:<><path d="m5 15 10-10 4 4-10 10-5 1zM13 7l4 4"/></>,
    trash:<><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></>,
    search:<><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></>,
    info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
    download:<><path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/></>,
    external:<><path d="M14 4h6v6m0-6-9 9M10 5H4v15h15v-6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">{paths[name]||paths.info}</svg>;
}
function Metric({label,value,detail,icon,tone}:{label:string;value:string;detail:string;icon:string;tone:string}){
  return <article className="metric"><div className="metric-top"><span>{label}</span><span className={"metric-icon "+tone}><Icon name={icon}/></span></div><strong>{value}</strong><p>{detail}</p></article>;
}
function SubjectTag({subject}:{subject:Subject}){return <span className={"subject-tag "+colors[subject]}>{initials[subject]}</span>}
function Modal({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){
  useEffect(()=>{const fn=(event:KeyboardEvent)=>{if(event.key==="Escape")onClose()};document.addEventListener("keydown",fn);return()=>document.removeEventListener("keydown",fn)},[onClose]);
  return <div className="modal-shade" onClick={onClose}><section role="dialog" aria-modal="true" aria-label={title} className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close"/></button></div>{children}</section></div>;
}
export default function Home(){
  const [tasks,setTasks]=useState<Task[]>(demoTasks(demoStart));
  const [start,setStart]=useState(demoStart);
  const [availability,setAvailability]=useState(defaultAvailability);
  const [ready,setReady]=useState(false);
  const [view,setView]=useState<View>("overview");
  const [plan,setPlan]=useState<Plan|null>(null);
  const [apiStatus,setApiStatus]=useState<"loading"|"ok"|"error">("loading");
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  const [editId,setEditId]=useState<string|null>(null);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [deleteId,setDeleteId]=useState<string|null>(null);
  const [reset,setReset]=useState(false);
  const [explain,setExplain]=useState(false);
  const [filter,setFilter]=useState("all");
  const [query,setQuery]=useState("");
  const [formError,setFormError]=useState("");
  const [storageOk,setStorageOk]=useState(true);
  const [dayIndex,setDayIndex]=useState(0);
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    const today=localToday();
    try{
      const raw=localStorage.getItem(KEY);
      if(raw){const saved=validate(JSON.parse(raw));setTasks(saved.tasks);setStart(saved.start);setAvailability(saved.availability);}
      else{setStart(today);setTasks(demoTasks(today))}
    }catch{setStart(today);setTasks(demoTasks(today))}
    setReady(true);
  },[]);
  useEffect(()=>{
    if(!ready)return;
    try{localStorage.setItem(KEY,JSON.stringify({tasks,start,availability}));setStorageOk(true)}catch{setStorageOk(false)}
    const controller=new AbortController();
    setApiStatus("loading");setError("");
    const timer=setTimeout(()=>{
      fetch("/api/plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tasks,start,availability}),signal:controller.signal})
      .then(async r=>{const j=await r.json() as {error?:string;plan?:Plan};if(!r.ok)throw new Error(j.error||"Plan request failed");if(!j.plan)throw new Error("Invalid response");setPlan(j.plan);setApiStatus("ok")})
      .catch(e=>{if(e.name!=="AbortError"){setApiStatus("error");setError(e.message||"Could not reach planner.")}});
    },140);
    return()=>{clearTimeout(timer);controller.abort()};
  },[tasks,start,availability,ready,retry]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(""),2600);return()=>clearTimeout(timer)},[notice]);
  const open=tasks.filter(t=>!t.completed);
  const done=tasks.length-open.length;
  const estimate=open.reduce((s,t)=>s+t.minutes,0);
  const currentPlan=apiStatus==="ok"?plan:null;
  const risk=currentPlan?.unscheduled.filter(t=>t.status!=="Beyond week")||[];
  const riskIds=new Set(risk.map(t=>t.taskId));
  const scheduledById=new Map<string,number>();
  currentPlan?.days.forEach(day=>day.blocks.forEach(block=>scheduledById.set(block.taskId,(scheduledById.get(block.taskId)||0)+block.minutes)));
  const totalCapacity=availability.reduce((s,x)=>s+x,0);
  const progress=tasks.length?Math.round(done/tasks.length*100):0;
  const selected=currentPlan?.days[dayIndex];
  const filtered=useMemo(()=>tasks.filter(t=>{
    const matching=(t.title+" "+t.subject).toLowerCase().includes(query.toLowerCase());
    const type=filter==="all"||filter==="open"&&!t.completed||filter==="done"&&t.completed||filter==="high"&&!t.completed&&t.importance>=4;
    return matching&&type;
  }).sort((a,b)=>Number(a.completed)-Number(b.completed)||a.due.localeCompare(b.due)||b.importance-a.importance),[tasks,filter,query]);
  const nav=[["overview","grid","Overview"],["assignments","list","Assignments"],["plan","calendar","Weekly plan"],["availability","settings","Availability"]] as const;
  function newTask(){if(tasks.length>=100){setNotice("Workspace limit reached.");return}setEditId(null);setFormError("");setDraft({title:"",subject:"Computer Science",due:addDays(start,1),minutes:60,importance:3})}
  function editTask(t:Task){setEditId(t.id);setFormError("");setDraft({title:t.title,subject:t.subject,due:t.due,minutes:t.minutes,importance:t.importance})}
  function submitTask(e:FormEvent){e.preventDefault();if(!draft)return;try{
    const id=editId||crypto.randomUUID();
    const item:Task={...draft,id,completed:editId?tasks.find(t=>t.id===editId)?.completed||false:false};
    const next=editId?tasks.map(t=>t.id===id?item:t):[...tasks,item];
    setTasks(validate({tasks:next,start,availability}).tasks);setDraft(null);setNotice(editId?"Assignment updated":"Assignment added")
  }catch(e){setFormError(e instanceof Error?e.message:"Check assignment details")}}
  function toggle(t:Task){setTasks(old=>old.map(q=>q.id===t.id?{...q,completed:!q.completed}:q));setNotice(t.completed?"Assignment reopened":"Assignment completed")}
  function exportData(){const payload={tasks,start,availability,plan:currentPlan,exportedAt:new Date().toISOString()};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="studyflow-workspace.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice("Workspace exported")}
  const taskStatus=(t:Task)=>t.completed?"Completed":riskIds.has(t.id)?"At risk":t.due<start?"Overdue":t.due===start?"Due today":scheduledById.get(t.id)===t.minutes?"Scheduled":"Open";
  const title=view==="overview"?"Your study overview":view==="assignments"?"Assignments":view==="plan"?"Weekly plan":"Study availability";
  const subtitle=view==="overview"?"A clearer plan for every deadline.":view==="assignments"?"Capture, prioritize and track all of your coursework.":view==="plan"?"Your personalized schedule, generated around your available time.":"Set your daily study budget. StudyFlow adapts the plan automatically.";
  function selectView(v:View){setView(v);window.scrollTo({top:0,behavior:"smooth"})}
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="logo"><Icon name="logo" size={25}/></div><div><strong>StudyFlow</strong><span>ACADEMIC AGENT</span></div></div>
      <div className="navigation"><p>WORKSPACE</p>{nav.map(([v,icon,label])=><button key={v} className={"nav "+(view===v?"active":"")} onClick={()=>selectView(v)}><Icon name={icon}/><span>{label}</span>{v==="assignments"&&<b>{open.length}</b>}</button>)}</div>
      <div className="sidebar-bottom"><div className="side-card"><Icon name="spark" size={21}/><strong>Plan smarter.</strong><p>The scheduling engine prioritizes work by urgency and capacity.</p><button onClick={()=>setExplain(true)}>How it works</button></div><div className="workspace"><span className="avatar">SF</span><div><strong>Demo workspace</strong><small>{storageOk?"Saved on this device":"Local save unavailable"}</small></div></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb"><span>Workspace</span><Icon name="chevronR" size={14}/><strong>{nav.find(n=>n[0]===view)?.[2]}</strong></div><div className="top-actions"><span className="demo-label">DEMO DATA</span><button className="secondary" onClick={()=>setReset(true)}><Icon name="refresh" size={16}/><span>Reset demo</span></button></div></header>
      <div className="content">
        <div className="page-head"><div><div className="kicker"><span className="kicker-line"/> INTELLIGENT ACADEMIC PLANNING</div><h1>{title}</h1><p>{subtitle}</p></div><button className="primary" onClick={newTask}><Icon name="plus" size={20}/> Add assignment</button></div>
        <div className="demo-note"><Icon name="info" size={18}/><span>Try with sample assignments or create your own. Data is saved in this browser; the planning API processes it without storing it on the server. Avoid personal information.</span></div>
        {apiStatus==="error"&&<div className="error-banner"><Icon name="alert"/><span>Planner unavailable: {error}. Your assignments are still saved locally.</span><button onClick={()=>setRetry(x=>x+1)}>Retry</button></div>}
        {view==="overview"&&<>
          <section className="metrics">
            <Metric label="Active assignments" value={String(open.length)} detail={done+" completed in workspace"} icon="list" tone="purple"/>
            <Metric label="Planned this week" value={currentPlan?duration(currentPlan.totalMinutes):"—"} detail={duration(totalCapacity)+" available study time"} icon="clock" tone="teal"/>
            <Metric label="Deadline risks" value={currentPlan?String(risk.length):"—"} detail={risk.length?"Requires attention":"Based on current capacity"} icon="alert" tone="orange"/>
            <Metric label="Completion" value={progress+"%"} detail={done+" of "+tasks.length+" assignments"} icon="check" tone="blue"/>
          </section>
          <div className="hero-grid">
            <section className="panel week-panel">{weekPanel()}</section>
            <section className="panel focus-panel">{focusPanel()}</section>
          </div>
          <section className="panel assignments-panel">{assignmentPanel(true)}</section>
        </>}
        {view==="assignments"&&<section className="panel assignments-panel">{assignmentPanel(false)}</section>}
        {view==="plan"&&<><section className="panel week-panel large">{weekPanel()}</section><div className="plan-grid"><section className="panel focus-panel">{focusPanel()}</section><section className="panel risk-panel">{riskPanel()}</section></div></>}
        {view==="availability"&&<section className="panel availability-panel"><div className="panel-header"><div><h2>Weekly study capacity</h2><p>Choose your available minutes for each day in the displayed week.</p></div><span className="pill purple">{duration(totalCapacity)} total</span></div><label className="start-date">Week start<input type="date" value={start} min="2020-01-01" max="2090-12-31" onChange={e=>{if(e.target.value){setStart(e.target.value);setDayIndex(0)}}}/></label><div className="availability-list">{availability.map((minutes,i)=><div className="availability-item" key={i}><div><strong>{fmt(addDays(start,i),{weekday:"long"})}</strong><small>{fmt(addDays(start,i))}</small></div><input aria-label={fmt(addDays(start,i),{weekday:"long"})+" available minutes"} type="range" min={0} max={360} step={15} value={Math.min(minutes,360)} onChange={e=>setAvailability(a=>a.map((n,j)=>j===i?Number(e.target.value):n))}/><input type="number" min={0} max={720} aria-label={"Minutes on "+fmt(addDays(start,i))} value={minutes} onChange={e=>setAvailability(a=>a.map((n,j)=>j===i?Math.max(0,Math.min(720,Math.round(Number(e.target.value)||0))):n))}/><span>min</span></div>)}</div><div className="availability-footer"><button className="secondary" onClick={()=>setAvailability(defaultAvailability)}>Reset availability</button><button className="primary" onClick={()=>selectView("plan")}>View updated plan</button></div></section>}
        <footer className="footer"><span>StudyFlow · software engineering portfolio demo</span><div><button onClick={exportData}><Icon name="download" size={15}/> Export workspace</button><button onClick={()=>setExplain(true)}><Icon name="info" size={15}/> About the engine</button></div></footer>
      </div>
    </main>
    {notice&&<div className="toast" role="status"><Icon name="check" size={18}/>{notice}</div>}
    {draft&&<Modal title={editId?"Edit assignment":"Add assignment"} onClose={()=>setDraft(null)}><form onSubmit={submitTask}><div className="form-grid"><label className="full">Assignment name<input autoFocus required maxLength={100} placeholder="e.g. Data structures problem set" value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label><label className="full">Subject<select value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value as Subject})}>{subjects.map(s=><option key={s}>{s}</option>)}</select></label><label>Deadline<input type="date" required min="2020-01-01" max="2090-12-31" value={draft.due} onChange={e=>setDraft({...draft,due:e.target.value})}/></label><label>Estimated minutes<input type="number" required min={1} max={2400} value={draft.minutes} onChange={e=>setDraft({...draft,minutes:Number(e.target.value)})}/></label><label className="full">Importance<select value={draft.importance} onChange={e=>setDraft({...draft,importance:Number(e.target.value)})}><option value={5}>5 — Critical</option><option value={4}>4 — High</option><option value={3}>3 — Medium</option><option value={2}>2 — Low</option><option value={1}>1 — Optional</option></select></label></div>{formError&&<p className="form-error">{formError}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={()=>setDraft(null)}>Cancel</button><button className="primary" type="submit">{editId?"Save changes":"Add assignment"}</button></div></form></Modal>}
    {deleteId&&<Modal title="Delete assignment?" onClose={()=>setDeleteId(null)}><p>This removes the assignment and replans your week.</p><div className="modal-actions"><button className="secondary" onClick={()=>setDeleteId(null)}>Cancel</button><button className="danger" onClick={()=>{setTasks(tasks.filter(t=>t.id!==deleteId));setDeleteId(null);setNotice("Assignment deleted")}}>Delete assignment</button></div></Modal>}
    {reset&&<Modal title="Reset demo workspace?" onClose={()=>setReset(false)}><p>This replaces your current browser-local assignments and availability with the sample data.</p><div className="modal-actions"><button className="secondary" onClick={()=>setReset(false)}>Cancel</button><button className="primary" onClick={()=>{const today=localToday();setTasks(demoTasks(today));setStart(today);setAvailability(defaultAvailability);setDayIndex(0);setReset(false);setNotice("Demo reset")}}>Reset demo</button></div></Modal>}
    {explain&&<Modal title="How the scheduling engine works" onClose={()=>setExplain(false)}><div className="explain"><p>StudyFlow uses an explainable <strong>least-slack greedy scheduler</strong>, not a language model.</p><ol><li>Validate assignment deadlines, importance and estimated effort.</li><li>Calculate available study minutes before each deadline and subtract remaining work.</li><li>Allocate up to 30-minute blocks to the lowest-slack assignment, breaking ties by importance and deadline.</li><li>Flag unfinished overdue or at-risk work instead of scheduling it after the deadline.</li></ol><p>The frontend sends a JSON request to a server-side planning API. The server returns your schedule; the browser saves your assignment data locally.</p><p><strong>Trade-off:</strong> The heuristic is deterministic and transparent, but is not guaranteed to find the optimal schedule.</p><a className="api-link" href="/api/plan" target="_blank" rel="noreferrer">View API status <Icon name="external" size={15}/></a></div><div className="modal-actions"><button className="primary" onClick={()=>setExplain(false)}>Done</button></div></Modal>}
  </div>;

  function weekPanel(){return <>
    <div className="panel-header"><div><h2>Weekly study plan</h2><p>{fmt(start)} – {fmt(addDays(start,6))} · {duration(totalCapacity)} available</p></div><div className="week-controls"><button aria-label="Previous week" className="icon-button" onClick={()=>{setStart(addDays(start,-7));setDayIndex(0)}}><Icon name="chevronL" size={18}/></button><button aria-label="Next week" className="icon-button" onClick={()=>{setStart(addDays(start,7));setDayIndex(0)}}><Icon name="chevronR" size={18}/></button></div></div>
    <div className="capacity-line"><span><i/> {currentPlan?duration(currentPlan.totalMinutes)+" scheduled":"Calculating schedule…"}</span><span>{currentPlan&&totalCapacity?Math.round(currentPlan.totalMinutes/totalCapacity*100):0}% capacity</span></div>
    <div className="capacity-track"><div style={{width:(currentPlan&&totalCapacity?Math.min(100,currentPlan.totalMinutes/totalCapacity*100):0)+"%"}}/></div>
    <div className="week-days">{Array.from({length:7},(_,i)=>{const day=addDays(start,i);const p=currentPlan?.days[i];return <button key={day} className={"day "+(i===dayIndex?"selected":"")} onClick={()=>setDayIndex(i)} aria-pressed={i===dayIndex}><span>{fmt(day,{weekday:"short"})}</span><b>{fmt(day,{day:"numeric"})}</b><div className="day-bar"><div style={{height:(p&&p.capacity?p.used/p.capacity*100:0)+"%"}}/></div><small>{p?duration(p.used):"—"}</small></button>})}</div>
    <div className="selected-summary"><span><strong>{fmt(addDays(start,dayIndex),{weekday:"long",month:"short",day:"numeric"})}</strong><small>{selected?duration(selected.used)+" planned · "+duration(selected.capacity)+" available":"Awaiting plan"}</small></span><button className="text-button" onClick={()=>selectView("availability")}>Edit availability</button></div>
    <div className="week-foot"><span className={"engine-label "+(apiStatus==="ok"?"good":"pending")}><i/>{apiStatus==="ok"?"Plan generated by server":apiStatus==="loading"?"Replanning…":"Plan unavailable"}</span><button className="text-button" onClick={()=>setExplain(true)}>How it works</button></div>
  </>}
  function focusPanel(){return <>
    <div className="panel-header"><div><h2>{dayIndex===0?"Focus day":"Daily focus"}</h2><p>{fmt(addDays(start,dayIndex),{weekday:"long",month:"short",day:"numeric"})}</p></div><div className="focus-icon"><Icon name="spark"/></div></div>
    <div className="focus-list">{selected?.blocks.length?selected.blocks.map((b,i)=><div className="focus-item" key={b.taskId+i}><SubjectTag subject={b.subject}/><div><strong>{b.title}</strong><small>{b.subject} · Due {fmt(b.due)}</small></div><b className="focus-duration">{duration(b.minutes)}</b></div>):<div className="empty"><Icon name="calendar" size={27}/><strong>{apiStatus==="loading"?"Generating your plan…":"No study blocks scheduled"}</strong><small>{apiStatus==="loading"?"The planner is calculating your availability.":"Add an assignment or increase your availability."}</small></div>}</div>
    <div className="focus-footer"><span>Total focus time</span><strong>{selected?duration(selected.used):"—"}</strong></div>
    {risk.length>0&&<button className="risk-strip" onClick={()=>selectView("plan")}><Icon name="alert" size={16}/>{risk.length} deadline {risk.length===1?"risk":"risks"} identified</button>}
  </>}
  function riskPanel(){return <><div className="panel-header"><div><h2>Unscheduled work</h2><p>Items that need additional time or prioritization.</p></div><span className="metric-icon orange"><Icon name="alert"/></span></div><div className="risk-list">{currentPlan?.unscheduled.length?currentPlan.unscheduled.map(t=><div className="risk-item" key={t.taskId}><strong>{t.title}</strong><small>{t.status} · {duration(t.minutes)} remaining · Due {fmt(t.due)}</small></div>):<div className="empty"><Icon name="check" size={28}/><strong>{apiStatus==="ok"?"All pending work fits":"Waiting for plan"}</strong><small>{apiStatus==="ok"?"No unscheduled assignments in this workspace.":""}</small></div>}</div></>}
  function assignmentPanel(compact:boolean){return <>
    <div className="panel-header"><div><h2>{compact?"Your assignments":"All assignments"}</h2><p>Manage deadlines and effort estimates.</p></div>{compact?<button className="text-button" onClick={()=>selectView("assignments")}>View all</button>:<button className="secondary" onClick={exportData}><Icon name="download" size={16}/> Export</button>}</div>
    <div className="table-tools"><div className="segmented">{[["all","All"],["open","Open"],["high","High priority"],["done","Completed"]].map(([v,l])=><button key={v} onClick={()=>setFilter(v)} className={v===filter?"on":""}>{l}</button>)}</div><label className="search"><Icon name="search" size={17}/><input aria-label="Search assignments" placeholder="Search assignments" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    <div className="table-wrap"><table><thead><tr><th>Assignment</th><th>Deadline</th><th>Effort</th><th>Priority</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{(compact?filtered.slice(0,5):filtered).map(t=><tr key={t.id} className={t.completed?"completed":""}><td><div className="task-cell"><button className={"checkbox "+(t.completed?"checked":"")} aria-label={t.completed?"Reopen "+t.title:"Complete "+t.title} onClick={()=>toggle(t)}>{t.completed&&<Icon name="check" size={14}/>}</button><SubjectTag subject={t.subject}/><div><strong>{t.title}</strong><small>{t.subject}</small></div></div></td><td>{fmt(t.due)}</td><td>{duration(t.minutes)}</td><td><span className={"priority "+priority(t.importance).toLowerCase()}><i/>{priority(t.importance)}</span></td><td><span className={"status "+(t.completed?"complete":riskIds.has(t.id)||t.due<start?"risk":scheduledById.get(t.id)===t.minutes?"scheduled":"neutral")}>{taskStatus(t)}</span></td><td><div className="row-actions"><button className="icon-button" aria-label={"Edit "+t.title} onClick={()=>editTask(t)}><Icon name="edit" size={15}/></button><button className="icon-button" aria-label={"Delete "+t.title} onClick={()=>setDeleteId(t.id)}><Icon name="trash" size={15}/></button></div></td></tr>)}</tbody></table>{!filtered.length&&<div className="empty"><Icon name="list" size={24}/><strong>No assignments found</strong><small>Try another filter or add a task.</small></div>}</div>
    <div className="table-footer"><span>{compact?Math.min(5,filtered.length):filtered.length} of {filtered.length} matching assignments</span><button className="text-button" onClick={newTask}><Icon name="plus" size={16}/> Add assignment</button></div>
  </>}
}
