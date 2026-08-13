import postgres from "postgres";
const db=postgres(process.env.DATABASE_URL,{ssl:"require",max:1});
try{const rows=await db`select id from workspaces`;for(const row of rows){const response=await fetch(`${process.env.MODRADAR_INTERNAL_URL}/api/cron/scan`,{method:"POST",headers:{authorization:`Bearer ${process.env.CRON_SECRET}`,"content-type":"application/json"},body:JSON.stringify({workspaceId:row.id})});if(!response.ok)console.error("Scan failed",row.id,response.status)} }finally{await db.end()}
