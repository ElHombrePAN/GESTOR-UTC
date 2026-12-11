const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
export default {async fetch(req,env){
  const path=new URL(req.url).pathname;
  if(path==='/api/team'){
    const room=req.headers.get('X-Demo-Room')||'';
    if(!/^[a-f0-9-]{36}$/.test(room))return json({error:'Sala inválida'},400);
    const db=env.DB;
    if(req.method==='GET'){
      const after=Number(new URL(req.url).searchParams.get('after')||0);
      const {results}=await db.prepare('SELECT rev,kind,body FROM team_events WHERE room=? AND rev>? ORDER BY rev LIMIT 100').bind(room,after).all();
      return json(results.map(e=>({...e,body:JSON.parse(e.body)})));
    }
    if(req.method!=='POST')return json({},405);
    const {rev,kind,body,id}=await req.json();
    if(!Number.isSafeInteger(rev)||rev<0||!['task','attendance','cut','advisor'].includes(kind)||!body||typeof id!=='string'||id.length>60)return json({},400);
    const payload=JSON.stringify(body);
    if(!['attendance','task'].includes(kind))return json({error:'Acción fuera de esta edición.'},403);
    if(!isValid(kind,body))return json({error:'Datos de demostración inválidos.'},400);
    if(new TextEncoder().encode(payload).length>1500000)return json({error:'Divide la carga en lotes más pequeños.'},413);
    const prior=await db.prepare('SELECT rev FROM team_events WHERE room=? AND request_id=?').bind(room,id).first();
    if(prior)return json(prior);
    const q=await db.prepare('INSERT OR IGNORE INTO team_events(room,rev,request_id,kind,body) SELECT ?,?,?,?,? WHERE (SELECT COALESCE(MAX(rev),0) FROM team_events WHERE room=?)=?').bind(room,rev+1,id,kind,payload,room,rev).run();
    return q.meta.changes?json({rev:rev+1}):json({error:'Hay cambios del equipo. Revisa la versión actual y vuelve a intentar.'},409);
  }
  if(req.method==='GET'&&Object.hasOwn(assets,path)){
    const type=path==='/'?'text/html':'application/javascript';
    return new Response(assets[path],{headers:{'content-type':type+'; charset=utf-8','cache-control':'no-cache'}});
  }
  return new Response('Not found',{status:404});
}};

function isValid(kind,b){
  const safe=(v)=>typeof v==='string'?!/[<>]/.test(v):v&&typeof v==='object'?Object.entries(v).every(([k,x])=>!['__proto__','prototype','constructor'].includes(k)&&safe(x)):true;
  if(!safe(b))return false;
  const id=v=>typeof v==='string'&&/^[A-Za-z0-9-]{1,35}$/.test(v);
  const name=v=>typeof v==='string'&&/^[-\p{L}\p{N} .’'_@]{0,100}$/u.test(v);
  if(kind==='advisor')return name(b.name)&&name(b.source)&&b.name.trim().length>0&&b.source.trim().length>0&&typeof b.at==='string';
  if(kind==='task')return id(b.opp)&&b.fields&&Object.keys(b.fields).every(k=>['student','name','campus','owner','state','routingSource'].includes(k))&&name(b.fields.owner)&&['Pendiente','En gestión','Resuelta'].includes(b.fields.state)&&Array.isArray(b.events)&&b.events.length>0&&b.events.every(e=>typeof e.text==='string'&&e.text.length<=500&&typeof e.kind==='string'&&typeof e.actor==='string');
  if(kind==='attendance')return Array.isArray(b.logs)&&b.logs.every(l=>id(l.id)&&name(l.event)&&!['__proto__','constructor','prototype'].includes(l.event)&&['director','bio'].includes(l.source)&&['Sí','No','Pendiente'].includes(l.value));
  return Array.isArray(b.rows)&&b.rows.every(r=>id(r.id)&&id(r.opp)&&name(r.advisor)&&name(r.name)&&Object.keys(r).every(k=>['id','opp','name','advisor','campus','period','turn','level','program','month','status','zone','absent','cutVersion'].includes(k)));
}
