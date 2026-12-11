const teamTasks=new Map(), teamStates=['Pendiente','En gestión','Resuelta'];
let teamAdvisor='', boardScope='mine', boardCampus='', boardOwner='', teamRev=0, teamBusy=false, teamReady=false;
const roomPattern=/^[a-f0-9-]{36}$/;
let teamRoom=location.hash.slice(1);
if(!roomPattern.test(teamRoom)){
  teamRoom=localStorage.getItem('utc-demo-room');
  if(!roomPattern.test(teamRoom||''))teamRoom=crypto.randomUUID();
}
localStorage.setItem('utc-demo-room',teamRoom);
const teamHeaders={'Content-Type':'application/json','X-Demo-Room':teamRoom};
const teamName=()=>role==='advisor'?teamAdvisor:actor();
const teamUsers=new Map();
const userKey=value=>String(value||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-MX');
const roster=()=>[...teamUsers.values()].map(u=>u.name).sort((a,b)=>a.localeCompare(b,'es'));
function advisorFor(value){
  const key=userKey(value);
  return key?[...teamUsers.values()].find(u=>userKey(u.source)===key||userKey(u.name)===key)?.name||'':'';
}
function manageTeam(){
  if(!['admin','supervisor'].includes(role))return;
  const known=[...new Set(records.map(r=>r.advisor).filter(v=>v&&!advisorFor(v)))].sort();
  const items=roster().map(name=>{const u=teamUsers.get(userKey(name));return `<li><b>${esc(name)}</b><span>${esc(u.source)}</span></li>`}).join('');
  showModal('Usuarios de Postventa',`<form id="newAdvisor" class="adviser-form" onsubmit="event.preventDefault();createAdvisor()">
    <label>Nombre del asesor<input id="advisorName" required maxlength="100" autocomplete="off" placeholder="Nombre que verá el equipo"></label>
    <label>Asesor en la base<input id="advisorSource" list="sourceAdvisors" maxlength="100" autocomplete="off" placeholder="Usar el mismo nombre"></label>
    <datalist id="sourceAdvisors">${known.map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist>
    <p class="sub">El valor de la columna Asesor vincula las matrículas con su bandeja.</p>
    <button class="btn primary" type="submit">Dar de alta</button></form>
    <h3>Asesores activos · ${teamUsers.size}</h3>${items?`<ul class="advisor-list">${items}</ul>`:'<p class="sub">Aún no hay asesores dados de alta en esta sala.</p>'}`,btn('Cerrar','closeModal()'));
}
async function createAdvisor(){
  if(!['admin','supervisor'].includes(role))return;
  const name=$('advisorName').value.trim(),source=$('advisorSource').value.trim()||name;
  if(!name||advisorFor(name)||advisorFor(source)||[name,source].some(v=>userKey(v)==='sin asignar')){toast('El nombre o el identificador ya está en uso o es inválido');return}
  if(await commitTeam('advisor',{name,source,at:new Date().toISOString()})){closeModal();render();toast('Asesor dado de alta · bandeja disponible')}
}
function refreshProfiles(){
  const sel=$('role'), current=sel.value;
  sel.querySelectorAll('[data-advisor]').forEach(e=>e.remove());
  for(const name of roster()){const o=new Option('Vista asesor · '+name,'advisor:'+name);o.dataset.advisor=name;sel.add(o)}
  sel.value=current;
}
function taskEvent(kind,text,internal=false){return {kind,text,internal,actor:teamName(),at:new Date().toISOString()}}
function acceptEvent({kind,body:b,rev}){
  if(kind==='advisor'){
    teamUsers.set(userKey(b.name),{name:b.name,source:b.source});
    for(const t of teamTasks.values()){
      if(t.state==='Resuelta'||t.owner||!t.routingSource||advisorFor(t.routingSource)!==b.name)continue;
      t.owner=b.name;t.revision=rev;
      t.history.push({kind:'Asignación por alta',actor:'Postventa',text:b.name,internal:true,at:b.at});
    }
    refreshProfiles();
  }else if(kind==='task'){
    let t=teamTasks.get(b.opp);
    if(!t){t={opp:b.opp,folio:'PV-'+String(rev).padStart(5,'0'),history:[]};teamTasks.set(b.opp,t)}
    const owner=advisorFor(b.fields.owner);
    const routingSource=b.fields.routingSource??(b.fields.owner&&!owner?b.fields.owner:t.routingSource);
    Object.assign(t,b.fields,{owner,routingSource,revision:rev});t.history.push(...b.events);
  }else if(kind==='attendance'){
    for(const log of b.logs){const r=records.find(x=>x.id===log.id);if(!r)continue;
      if(!r.att[log.event])r.att[log.event]={director:'Pendiente',bio:'Pendiente'};
      r.att[log.event][log.source]=log.value;logs.unshift(log)}
    if(b.batch)batches.unshift(b.batch);
    if(b.reverse){const batch=batches.find(x=>x.id===b.reverse);if(batch)batch.reversed=true}
  }else if(kind==='cut'){
    for(const fields of b.rows){let r=records.find(x=>x.opp===fields.opp);if(r)Object.assign(r,fields);else records.push({...fields,att:emptyAtt()})}
    if(b.cut){cutHistory.unshift(b.cut);lastImport=b.cut.date}
    if(b.reverse){const c=cutHistory.find(x=>x.id===b.reverse);if(c)c.reversed=true}
    refreshProfiles();
  }
  teamRev=rev;
}
async function readTeam(){
  let changed=false,list;
  do{const res=await fetch('/api/team?after='+teamRev,{headers:teamHeaders,cache:'no-store'});
    if(!res.ok)throw Error('No se pudo consultar la sala.');
    list=await res.json();for(const e of list){if(e.rev>teamRev){acceptEvent(e);changed=true}}
  }while(list.length===100);
  return changed;
}
async function syncTeam(force=false){
  if(teamBusy)return;teamBusy=true;
  try{const changed=await readTeam();const wasReady=teamReady;teamReady=true;
    if((changed||force||!wasReady)&&!$('modal').classList.contains('open')&&!document.activeElement?.matches('input,textarea,select'))render();
    $('roomStatus').textContent='Sala conectada';
  }catch{$('roomStatus').textContent='Sin conexión · reintentando';teamReady=false}finally{teamBusy=false}
}
async function commitTeam(kind,body){
  if(teamBusy||!teamReady){toast('Espera la conexión a la sala e intenta de nuevo');return false}
  teamBusy=true;
  const payload=JSON.stringify({kind,body,rev:teamRev,id:crypto.randomUUID()});
  try{
    let res;
    try{res=await fetch('/api/team',{method:'POST',headers:teamHeaders,body:payload})}
    catch{res=await fetch('/api/team',{method:'POST',headers:teamHeaders,body:payload})}
    if(!res.ok){if(res.status===409)await readTeam();throw Error((await res.json()).error||'No se confirmó el guardado')}
    const answer=await res.json();if(answer.rev>teamRev)acceptEvent({kind,body,rev:answer.rev});
    return true;
  }catch(e){toast(e.message||'No se confirmó el guardado');return false}finally{teamBusy=false}
}
async function sendCampusNotice(opp){
  const r=pvRows().find(x=>x.opp===opp),text=$('pvNote').value.trim();
  if(role!=='director'||!r)return;
  if(!text){toast('Escribe lo que confirmó el campus');return}
  const old=teamTasks.get(opp);
  const fields={student:r.id,name:r.name,campus:r.campus,owner:old?old.owner:advisorFor(r.advisor),routingSource:old?.routingSource??r.advisor??'',state:old?.state==='En gestión'?'En gestión':'Pendiente'};
  if(await commitTeam('task',{opp,fields,events:[taskEvent('Aviso de campus',text)]})){
    closeModal();render();toast('Aviso guardado · '+teamTasks.get(opp).folio)}
}
function teamBoard(){
  const supervisor=role!=='advisor';
  const opts=(values,selected)=>values.map(v=>`<option ${v===selected?'selected':''}>${esc(v)}</option>`).join('');
  const all=[...teamTasks.values()];
  const rows=all.filter(t=>(!boardCampus||t.campus===boardCampus)&&(supervisor||boardScope==='all'||t.owner===teamAdvisor)&&(!supervisor||!boardOwner||(t.owner||'Sin asignar')===boardOwner));
  const controls=`<div class="board-filters adviser-form">${supervisor?`<label>Responsable <select onchange="boardOwner=this.value;render()"><option value="">Todos</option>${opts(['Sin asignar',...roster()],boardOwner)}</select></label>`:`<label>Vista <select onchange="boardScope=this.value;render()"><option value="mine">Mis tareas</option><option value="all" ${boardScope==='all'?'selected':''}>Todo el equipo</option></select></label>`}<label>Campus <select onchange="boardCampus=this.value;render()"><option value="">Todos</option>${opts([...new Set(all.map(t=>t.campus))].sort(),boardCampus)}</select></label></div>`;
  return title('Tablero de Postventa',supervisor?'Concentrador de tareas del equipo':teamAdvisor,(supervisor?btn('Usuarios de Postventa','manageTeam()','primary'):'')+btn('Actualizar','syncTeam(true)'))+panel('Tareas',rows.length+' en esta vista',controls)+`<div class="team-board">${teamStates.map(state=>{const group=rows.filter(t=>t.state===state).reverse();return `<section class="panel"><h2>${state} · ${group.length}</h2>${group.map(t=>`<button class="task-card" onclick="openTask(${esc(jsarg(t.opp))})"><small>${esc(t.folio)} · ${esc(t.campus)}</small><strong>${esc(t.name)}</strong><span>${esc(t.student)} · ${esc(t.owner||'Sin asignar')}</span></button>`).join('')||'<p class="sub">Sin tareas</p>'}</section>`}).join('')}</div>`;
}
let editingRevision=0;
function openTask(opp){
  const t=teamTasks.get(opp);if(!t||!allow('board'))return;
  editingRevision=t.revision;
  const supervisor=role!=='advisor',edit=supervisor||t.owner===teamAdvisor;
  const opts=(list,cur)=>list.map(v=>`<option value="${esc(v)}" ${v===cur?'selected':''}>${esc(v||'Sin asignar')}</option>`).join('');
  showModal(esc(t.folio),`<section class="task-summary"><strong>${esc(t.name)}</strong><span>${esc(t.student)} · ${esc(t.campus)}</span><small>${esc(t.owner||'Sin asignar')} · ${esc(t.state)}</small></section><ol class="task-timeline">${t.history.map(h=>`<li><b>${esc(h.kind)}</b><small>${esc(h.actor)} · ${esc(dateMX(h.at))}</small><p>${esc(h.text)}</p></li>`).join('')}</ol>${edit?`<div class="adviser-form task-edit">${supervisor?`<label>Responsable <select id="taskOwner">${opts(['',...roster()],t.owner)}</select></label>`:''}<label>Estado <select id="taskState">${opts(teamStates,t.state)}</select></label><label class="task-response">Respuesta visible para el campus<textarea id="taskReply" rows="3" maxlength="500"></textarea></label></div>`:''}`,edit?btn('Guardar cambios',`saveTask(${esc(jsarg(opp))})`,'primary'):btn('Cerrar','closeModal()'));
}
async function saveTask(opp){
  const t=teamTasks.get(opp);if(!t||!allow('board')||(role==='advisor'&&t.owner!==teamAdvisor))return;
  if(t.revision!==editingRevision){toast('El equipo actualizó la tarea. Vuelve a abrirla antes de guardar.');return}
  const owner=$('taskOwner')?.value??t.owner,state=$('taskState').value,reply=$('taskReply').value.trim(),events=[];
  if(state==='Resuelta'&&t.state!==state&&!reply){toast('Indica la resolución para el campus');return}
  if(owner!==t.owner)events.push(taskEvent('Reasignación',(t.owner||'Sin asignar')+' → '+(owner||'Sin asignar'),true));
  if(state!==t.state)events.push(taskEvent('Cambio de estado',state));
  if(reply)events.push(taskEvent('Respuesta de Postventa',reply));
  if(!events.length){toast('Sin cambios para guardar');return}
  if(await commitTeam('task',{opp,fields:{owner,state,...(owner!==t.owner?{routingSource:''}:{})},events})){closeModal();render();toast('Tarea actualizada')}
}
function persistAttendance(action){
  return async function(...args){
    if(!teamReady||teamBusy){toast('Espera la conexión a la sala');return}
    const before=logs.length,priorBatches=structuredClone(batches),oldToast=toast;
    let message='';
    try{toast=s=>message=s;action(...args)}finally{toast=oldToast}
    const delta=logs.splice(0,logs.length-before);
    if(!delta.length){if(message)toast(message);return}
    const batch=batches.length>priorBatches.length?batches[0]:null;
    const reverse=batches.find(b=>b.reversed&&!priorBatches.find(x=>x.id===b.id)?.reversed)?.id;
    batches=priorBatches;
    for(const l of delta){records.find(r=>r.id===l.id).att[l.event][l.source]=l.old}
    render();const ok=await commitTeam('attendance',{logs:delta.reverse(),batch,reverse});
    render();if(args[2]===true)student(args[0]);if(ok)toast(message||'Asistencia guardada en la sala');
  }
}
mark=persistAttendance(mark);confirmMark=persistAttendance(confirmMark);
applyBulk=persistAttendance(applyBulk);reverseBatch=persistAttendance(reverseBatch);
function persistCut(action){
  return async function(...args){
    if(role!=='admin'||!teamReady||teamBusy){toast('Espera la conexión a la sala');return}
    const original=structuredClone(records),history=structuredClone(cutHistory),last=lastImport,fieldCount=fieldChanges.length;
    const oldToast=toast;let message='';
    try{toast=s=>message=s;action(...args)}finally{toast=oldToast}
    const cut=cutHistory.length>history.length?cutHistory[0]:null;
    const reverse=cutHistory.find(c=>c.reversed&&!history.find(x=>x.id===c.id)?.reversed)?.id;
    if(!cut&&!reverse){if(message)toast(message);return}
    const touched=(cut||cutHistory.find(c=>c.id===reverse)).changes.map(x=>x.opp);
    const targets=new Set(touched);
    const rows=records.filter(r=>targets.has(r.opp)).map(r=>Object.fromEntries([...importFields,'zone','absent','cutVersion'].map(k=>[k,r[k]])));
    records=original;cutHistory.splice(0,cutHistory.length,...history);lastImport=last;fieldChanges.splice(0,fieldChanges.length-fieldCount);
    const ok=await commitTeam('cut',{rows,cut,reverse});render();if(ok)toast(message);
  }
}
applyCut=persistCut(applyCut);reverseCut=persistCut(reverseCut);
let focusBefore=null;
const showOriginal=showModal,closeOriginal=closeModal;
showModal=function(...args){
  if(!$('modal').classList.contains('open'))focusBefore=document.activeElement;
  showOriginal(...args);document.querySelector('.shell').inert=true;
  ($('dialog').querySelector('textarea,input:not([type=hidden]),select')||$('dialog').querySelector('button')).focus();
};
closeModal=function(){
  closeOriginal();document.querySelector('.shell').inert=false;
  if(focusBefore?.isConnected)focusBefore.focus();focusBefore=null;
};
document.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||!$('modal').classList.contains('open'))return;
  const controls=[...$('dialog').querySelectorAll('button,input,textarea,select,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length);
  const first=controls[0],last=controls.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
});
async function shareRoom(){
  const url=new URL(location.href);url.hash=teamRoom;
  try{await navigator.clipboard.writeText(url.href);toast('Enlace de esta sala copiado')}
  catch{showModal('Compartir sala de prueba',`<label>Enlace de sala<input readonly value="${esc(url.href)}" onfocus="this.select()"></label>`,btn('Cerrar','closeModal()'))}
}
function teamStart(){
  refreshProfiles();$('role').value='director';
  render();syncTeam(true);setInterval(()=>{if(!document.hidden)syncTeam()},7000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncTeam()});
}
function mobileSearch(){routeAttendance();$('search')?.focus()}
function setSidebar(folded){
  document.body.classList.toggle('menu-folded',folded);
  const button=$('sidebarToggle');
  button.textContent=folded?'Mostrar menú':'Ocultar menú';
  button.setAttribute('aria-expanded',String(!folded));
}
function toggleSidebar(){
  const folded=!document.body.classList.contains('menu-folded');
  setSidebar(folded);localStorage.setItem('utc-menu-folded',String(folded));
}
setSidebar(localStorage.getItem('utc-menu-folded')==='true');

function operationsHome(){
  const rows=filtered(),campusGroups=new Map();
  for(const r of rows){
    if(!campusGroups.has(r.campus))campusGroups.set(r.campus,[]);
    campusGroups.get(r.campus).push(r);
  }
  const summarize=a=>{
    const {adm,val}=counts(a);
    return {base:a.length,admitted:adm,validated:val,combined:adm+val,official:sourceYes(a,officialSource),director:sourceYes(a,'director'),bio:sourceYes(a,'bio')};
  };
  const totals=summarize(rows);
  const countRate=(n,base)=>fmt(n)+' · '+pct(n,base);
  const metrics=[['Base del campus',fmt(totals.base),'Alumnos en la selección'],['Validados',fmt(totals.validated),pct(totals.validated,totals.base)+' de la base'],['Admitidos',pct(totals.admitted,totals.base),fmt(totals.admitted)+' alumnos'],['Validados + admitidos',pct(totals.combined,totals.base),fmt(totals.combined)+' alumnos'],['Asistencia oficial',pct(totals.official,totals.base),fmt(totals.official)+' alumnos · '+officialLabel7()]];
  const cards='<div class="ops-metrics">'+metrics.map(([label,value,detail])=>`<article><span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`).join('')+'</div>';
  const eventSelect=`<label class="field">Evento de asistencia<select onchange="ev=this.value;render()">${events.map(e=>`<option ${e===ev?'selected':''}>${esc(e)}</option>`).join('')}</select></label>`;
  const campusRows=[...campusGroups].sort(([a],[b])=>a.localeCompare(b,'es')).map(([c,a])=>{
    const m=summarize(a);
    return `<tr><td>${btn(esc(c),`filters.campus=[${esc(jsarg(c))}];render()`,'small')}</td><td>${fmt(m.base)}</td>${['validated','admitted','combined','director','bio','official'].map(k=>'<td>'+countRate(m[k],m.base)+'</td>').join('')}</tr>`;
  }).join('');
  return title('Operaciones por campus','Admisión y asistencia · '+ev,eventSelect)+filterbar()+cards+operationsInsights(rows,campusGroups)+
    panel('Comparativo de campus','Cantidad y porcentaje sobre la base de cada campus. Selecciona un plantel para consultar sus indicadores.',
    `<div class="tablebox"><table class="ops-table"><thead><tr>${['Campus','Base','Validados','Admitidos','V + A','Asistencia director','Biométrica','Oficial'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${campusRows||'<tr><td colspan="8">Sin alumnos para los filtros seleccionados.</td></tr>'}</tbody></table></div>`);
}
function operationsInsights(rows,groups){
  const rate=(n,d)=>d?Math.round(n*1000/d)/10:0;
  const focus=[...groups].map(([campus,list])=>{
    const {adm,val}=counts(list);
    const differences=list.filter(r=>{const {director,bio}=r.att[ev];return director!=='Pendiente'&&bio!=='Pendiente'&&director!==bio}).length;
    return {campus,gap:list.length-adm-val,missing:list.length-sourceYes(list,officialSource),differences};
  }).sort((a,b)=>b.missing-a.missing||b.gap-a.gap||a.campus.localeCompare(b.campus,'es')).slice(0,5);
  const rank=focus.map(x=>`<tr><td>${btn(esc(x.campus),`filters.campus=[${esc(jsarg(x.campus))}];render()`,'small')}</td><td>${fmt(x.gap)}</td><td>${fmt(x.missing)}</td><td>${fmt(x.differences)}</td></tr>`).join('');
  const byTurn=[...new Set(rows.map(r=>r.turn))].sort().map(label=>{const a=rows.filter(r=>r.turn===label);return {label,values:[rate(sourceYes(a,'director'),a.length),rate(sourceYes(a,'bio'),a.length)],names:['Director','Biométrico'],colors:['#1d65bd','#14806e']}});
  const byEvent=events.map(label=>({label,values:[rate(rows.filter(r=>{const a=r.att[label];return a&&(officialSource==='consolidada'?(a.director==='Sí'||a.bio==='Sí'):a[officialSource]==='Sí')}).length,rows.length)],action:`ev=${jsarg(label)};render()`}));
  return '<div class="vizlayout">'+panel('Asistencia por turno','Director (azul) y biométrico (verde) · '+ev,chartBar7(byTurn,{max:100,unit:'%'}))+panel('Asistencia por evento','Fuente oficial: '+officialLabel7()+' · selecciona un evento para actualizar el tablero.',rows.length?chartBar7(byEvent,{max:100,unit:'%'}):'<p>Sin alumnos en la selección.</p>')+'</div>'+
    panel('Campus que requieren seguimiento','Hasta cinco planteles, ordenados por alumnos sin asistencia oficial en '+ev+'.',`<div class="tablebox"><table class="ops-table"><thead><tr><th>Campus</th><th>Por validar o admitir</th><th>Sin asistencia oficial</th><th>Diferencias entre fuentes</th></tr></thead><tbody>${rank||'<tr><td colspan="4">Sin alumnos en la selección.</td></tr>'}</tbody></table></div>`);
}
