import { buildPlan, validate } from "../../../lib/planner";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const text=await request.text();
    if(text.length>80000) return Response.json({error:"Request too large."},{status:413});
    const input=validate(JSON.parse(text));
    return Response.json({plan:buildPlan(input),engine:"least-slack-v1"},{headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    return Response.json({error:error instanceof Error?error.message:"Invalid planning request."},{status:400});
  }
}
export async function GET() {
  return Response.json({status:"ok",engine:"least-slack-v1",description:"POST tasks, start (YYYY-MM-DD), and seven daily availability values in minutes."});
}
