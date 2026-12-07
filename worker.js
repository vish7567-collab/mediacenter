const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization"
};
const json = (data, status=200) => new Response(JSON.stringify(data), {
  status, headers: {...cors, "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store"}
});
const enc = new TextEncoder();
function b64u(bytes){ return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); }
async function sign(payload, secret){
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return b64u(await crypto.subtle.sign("HMAC",key,enc.encode(payload)));
}
async function validToken(token, env){
  try{
    const [p,s]=token.split(".");
    if(!p||!s||await sign(p,env.SESSION_SECRET)!==s)return false;
    const data=JSON.parse(atob(p.replace(/-/g,"+").replace(/_/g,"/")));
    return data.exp>Date.now();
  }catch{return false;}
}
async function gh(env, path, options={}){
  return fetch("https://api.github.com"+path,{...options,headers:{
    "Accept":"application/vnd.github+json","Authorization":"Bearer "+env.GITHUB_TOKEN,
    "X-GitHub-Api-Version":"2022-11-28","User-Agent":"mediacenter-news-publisher",
    ...(options.headers||{})
  }});
}
async function readNews(env){
  const path=`/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/data/news.json?ref=${env.GITHUB_BRANCH||"main"}`;
  const r=await gh(env,path);
  // Missing data file must never be treated as an empty list during publishing.
  if(r.status===404)throw new Error("data/news.json കണ്ടെത്താനായില്ല. പഴയ ഡാറ്റ സുരക്ഷയ്ക്കായി Save നിർത്തി.");
  if(!r.ok)throw new Error("GitHub read error: "+r.status);
  const d=await r.json();
  if(!d.content || typeof d.content!=="string")throw new Error("GitHub-ൽ news.json വായിക്കാനായില്ല. പഴയ ഡാറ്റ മാറ്റിയിട്ടില്ല.");
  const bytes=Uint8Array.from(atob(d.content.replace(/\n/g,"")),c=>c.charCodeAt(0));
  const items=JSON.parse(new TextDecoder().decode(bytes));
  if(!Array.isArray(items))throw new Error("news.json-ലെ ഡാറ്റാ ഘടന ശരിയല്ല. പഴയ ഡാറ്റ സുരക്ഷയ്ക്കായി Save നിർത്തി.");
  return items;
}
export default {
 async fetch(request,env){
  if(request.method==="OPTIONS")return new Response(null,{headers:cors});
  const url=new URL(request.url);
  try{
   if(url.pathname==="/api/login"&&request.method==="POST"){
    const {username,password}=await request.json();
    if(username!==env.ADMIN_USER||password!==env.ADMIN_PASSWORD)return json({error:"Username അല്ലെങ്കിൽ Password തെറ്റാണ്."},401);
    const payload=b64u(enc.encode(JSON.stringify({sub:username,exp:Date.now()+2*60*60*1000})));
    return json({token:payload+"."+await sign(payload,env.SESSION_SECRET)});
   }
   if(url.pathname==="/api/news"&&request.method==="GET"){
    return json(await readNews(env));
   }
   if(url.pathname.startsWith("/api/news/")&&request.method==="PUT"){
    const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/,"");
    if(!await validToken(token,env))return json({error:"Session expired. വീണ്ടും Login ചെയ്യുക."},401);
    const id=decodeURIComponent(url.pathname.slice("/api/news/".length));
    if(!id)return json({error:"News ID ആവശ്യമാണ്."},400);
    const patch=await request.json();
    for(const field of ["imageUrl","newsUrl","youtubeUrl","driveFolderUrl"]){
      if(patch[field]&&!/^https?:\/\//i.test(patch[field]))return json({error:"ശരിയായ URL നൽകുക."},400);
    }
    if(!patch.title||!patch.date||!patch.imageUrl)return json({error:"Title, Date, Image URL നിർബന്ധമാണ്."},400);
    const items=await readNews(env);
    const index=items.findIndex(item=>String(item.id)===id);
    if(index<0)return json({error:"ഈ കാർഡ് കണ്ടെത്താനായില്ല."},404);
    items[index]={...items[index],...patch,id:items[index].id};
    const path=`/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/data/news.json`;
    const existing=await gh(env,path+"?ref="+(env.GITHUB_BRANCH||"main"));
    if(!existing.ok)throw new Error("നിലവിലെ news.json പരിശോധിക്കാനായില്ല. പഴയ ഡാറ്റ മാറ്റിയിട്ടില്ല.");
    const sha=(await existing.json()).sha;
    if(!sha)throw new Error("GitHub file SHA ലഭിച്ചില്ല. പഴയ ഡാറ്റ മാറ്റിയിട്ടില്ല.");
    const content=btoa(String.fromCharCode(...enc.encode(JSON.stringify(items,null,2))));
    const put=await gh(env,path,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      message:"Update news card links: "+patch.title,content,branch:env.GITHUB_BRANCH||"main",sha
    })});
    if(!put.ok)return json({error:"GitHub update failed: "+await put.text()},502);
    return json({success:true,updatedId:id});
   }
   if(url.pathname==="/api/news"&&request.method==="POST"){
    const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/,"");
    if(!await validToken(token,env))return json({error:"Session expired. വീണ്ടും Login ചെയ്യുക."},401);
    const item=await request.json();
    if(!item.title||!item.date||!item.imageUrl)return json({error:"Title, Date, Image URL നിർബന്ധമാണ്."},400);
    for(const field of ["imageUrl","newsUrl","youtubeUrl"]){
      if(item[field]&&!/^https?:\/\//i.test(item[field]))return json({error:"ശരിയായ URL നൽകുക."},400);
    }
    const items=await readNews(env);
    items.unshift({id:"news-"+Date.now(),...item});
    const path=`/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/data/news.json`;
    const existing=await gh(env,path+"?ref="+(env.GITHUB_BRANCH||"main"));
    if(!existing.ok)throw new Error("നിലവിലെ news.json സുരക്ഷിതമായി പരിശോധിക്കാനായില്ല ("+existing.status+"). പഴയ ഡാറ്റ മാറ്റിയിട്ടില്ല.");
    const sha=(await existing.json()).sha;
    if(!sha)throw new Error("GitHub file SHA ലഭിച്ചില്ല. പഴയ ഡാറ്റ മാറ്റിയിട്ടില്ല.");
    const content=btoa(String.fromCharCode(...enc.encode(JSON.stringify(items,null,2))));
    const put=await gh(env,path,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      message:"Publish news card: "+item.title,content,branch:env.GITHUB_BRANCH||"main",...(sha?{sha}:{})
    })});
    if(!put.ok){const err=await put.text();return json({error:"GitHub update failed: "+err},502);}
    return json({success:true,count:items.length});
   }
   return json({error:"Not found"},404);
  }catch(e){return json({error:e.message||"Server error"},500);}
 }
};