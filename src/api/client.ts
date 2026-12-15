const base=import.meta.env.VITE_API_URL || "http://localhost:8000";
export async function api(path:string,method="GET",body?:unknown,token?:string){
 const response=await fetch(base+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(typeof error.detail==="string"?error.detail:"Falha na solicitação");}
 return response.status===204?null:response.json();
}