import{NextResponse}from"next/server";import{scanWorkspace}from"@/lib/scanner";
export async function POST(request:Request){if(request.headers.get("authorization")!==`Bearer ${process.env.CRON_SECRET}`)return NextResponse.json({error:"Unauthorized"},{status:401});const{workspaceId}=await request.json()as{workspaceId:string};return NextResponse.json(await scanWorkspace(workspaceId))}
