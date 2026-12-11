export const subjects = ["Computer Science", "Mathematics", "Engineering", "General Education", "Other"] as const;
export type Subject = typeof subjects[number];
export type Task = { id: string; title: string; subject: Subject; due: string; minutes: number; importance: number; completed: boolean };
export type PlanInput = { tasks: Task[]; start: string; availability: number[] };
export type Block = { taskId: string; title: string; subject: Subject; minutes: number; due: string };
export type DayPlan = { date: string; capacity: number; used: number; blocks: Block[] };
export type Unscheduled = { taskId: string; title: string; due: string; minutes: number; status: "Overdue" | "Deadline risk" | "Beyond week" };
export type Plan = { start: string; end: string; days: DayPlan[]; unscheduled: Unscheduled[]; totalMinutes: number; capacity: number; scheduledTaskIds: string[]; pendingMinutes: number; completedCount: number };
const DAY = 86400000;
export function validDate(value: unknown): value is string {
  if(typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value+"T00:00:00Z");
  return Number.isFinite(+d) && d.toISOString().slice(0,10) === value && value >= "2020-01-01" && value <= "2090-12-31";
}
export function addDays(day: string, n: number) { return new Date(+new Date(day+"T00:00:00Z")+n*DAY).toISOString().slice(0,10); }
export function daysBetween(a: string,b: string) { return Math.round((+new Date(b+"T00:00:00Z") - +new Date(a+"T00:00:00Z"))/DAY); }
export function localToday() {
  const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
export function validate(input: unknown): PlanInput {
  if(!input || typeof input !== "object") throw new Error("Expected a planning request.");
  const data=input as Record<string,unknown>;
  if(!validDate(data.start)) throw new Error("Choose a valid start date.");
  if(!Array.isArray(data.availability) || data.availability.length!==7 || data.availability.some(n=>!Number.isInteger(n)||n<0||n>720)) throw new Error("Provide seven daily availability values between 0 and 720 minutes.");
  if(!Array.isArray(data.tasks)||data.tasks.length>100) throw new Error("A workspace supports up to 100 assignments.");
  const ids=new Set<string>();
  const tasks:Task[]=data.tasks.map((raw:unknown)=>{
    if(!raw||typeof raw!=="object")throw new Error("Invalid assignment.");
    const t=raw as Record<string,unknown>;
    if(typeof t.id!=="string"||!t.id||t.id.length>80||ids.has(t.id))throw new Error("Assignment IDs must be unique.");
    ids.add(t.id);
    if(typeof t.title!=="string"||!t.title.trim()||t.title.length>100)throw new Error("Assignment names must be 1–100 characters.");
    if(!subjects.includes(t.subject as Subject))throw new Error("Choose a valid subject.");
    if(!validDate(t.due))throw new Error("Choose a valid deadline.");
    if(typeof t.minutes!=="number"||!Number.isInteger(t.minutes)||t.minutes<1||t.minutes>2400)throw new Error("Estimated effort must be 1–2400 whole minutes.");
    if(typeof t.importance!=="number"||!Number.isInteger(t.importance)||t.importance<1||t.importance>5||typeof t.completed!=="boolean")throw new Error("Priority must be 1–5.");
    return {id:t.id,title:t.title.trim(),subject:t.subject as Subject,due:t.due,minutes:t.minutes,importance:t.importance,completed:t.completed};
  });
  return {tasks,start:data.start,availability:[...data.availability] as number[]};
}
export function buildPlan(input: PlanInput): Plan {
  const {tasks,start,availability}=validate(input);
  const active=tasks.filter(t=>!t.completed);
  const remaining=new Map(active.map(t=>[t.id,t.minutes]));
  const planDays:DayPlan[]=availability.map((capacity,index)=>({date:addDays(start,index),capacity,used:0,blocks:[]}));
  for(let i=0;i<7;i++){
    const day=planDays[i]; let capacity=day.capacity;
    while(capacity>0){
      const eligible=active.filter(t=>remaining.get(t.id)!>0 && t.due>=day.date);
      if(!eligible.length) break;
      const slack=(t:Task)=>{
        // Only capacity available before the deadline contributes to slack.
        const cap=capacity+planDays.slice(i+1).filter(d=>d.date<=t.due).reduce((sum,d)=>sum+d.capacity,0);
        return cap-remaining.get(t.id)!;
      };
      eligible.sort((a,b)=>slack(a)-slack(b)||b.importance-a.importance||a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
      const t=eligible[0]; const duration=Math.min(30,capacity,remaining.get(t.id)!);
      const last=day.blocks.at(-1);
      if(last?.taskId===t.id)last.minutes+=duration;
      else day.blocks.push({taskId:t.id,title:t.title,subject:t.subject,minutes:duration,due:t.due});
      remaining.set(t.id,remaining.get(t.id)!-duration); capacity-=duration; day.used+=duration;
    }
  }
  const end=planDays[6].date;
  const unscheduled:Unscheduled[]=active.filter(t=>remaining.get(t.id)!>0).map(t=>({
    taskId:t.id,title:t.title,due:t.due,minutes:remaining.get(t.id)!,
    status:t.due<start?"Overdue":t.due<=end?"Deadline risk":"Beyond week",
  }));
  const scheduledTaskIds=[...new Set(planDays.flatMap(d=>d.blocks.map(b=>b.taskId)))];
  return {start,end,days:planDays,unscheduled,totalMinutes:planDays.reduce((s,d)=>s+d.used,0),
    capacity:availability.reduce((s,x)=>s+x,0),scheduledTaskIds,pendingMinutes:active.reduce((s,t)=>s+t.minutes,0),
    completedCount:tasks.filter(t=>t.completed).length};
}
export function demoTasks(start:string):Task[]{
  return [
    {id:"demo-1",title:"Java collections practice",subject:"Computer Science",due:addDays(start,1),minutes:90,importance:5,completed:false},
    {id:"demo-2",title:"Calculus problem set",subject:"Mathematics",due:addDays(start,2),minutes:120,importance:4,completed:false},
    {id:"demo-3",title:"Engineering design review",subject:"Engineering",due:addDays(start,3),minutes:150,importance:4,completed:false},
    {id:"demo-4",title:"Research outline",subject:"General Education",due:addDays(start,5),minutes:60,importance:3,completed:false},
    {id:"demo-5",title:"Data structures reading",subject:"Computer Science",due:addDays(start,6),minutes:90,importance:3,completed:false},
    {id:"demo-6",title:"Weekly quiz preparation",subject:"Mathematics",due:start,minutes:45,importance:3,completed:true},
  ];
}
