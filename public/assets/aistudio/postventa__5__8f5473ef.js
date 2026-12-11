// La etapa académica y el seguimiento del contacto se conservan por separado.
const pvStatuses = ['Ilocalizable','No contactado','En riesgo de baja','Seguimiento pendiente','Contactado','Cambio de ciclo','Admitido','Validado','Baja'];
const pvDemoContact = new Map();
const pvCampusSequence = new Map();
for (const r of records) {
  const n = pvCampusSequence.get(r.campus) || 0;
  if (!pvStatuses.includes(r.status)) {
    pvDemoContact.set(r.opp, pvStatuses[n % 6]);
    pvCampusSequence.set(r.campus,n + 1);
  }
}
const pvStatus = r => pvStatuses.includes(r.status) ? r.status : pvDemoContact.get(r.opp) || 'Sin clasificar';
let pvCampus='', pvSelected='', pvPending=false, pvPage=0;
const pvRows = () => scope().filter(r=>!r.absent);
const pvThread = r => teamTasks.get(r.opp)?.history || [];
const pvNeedsReview = r => teamTasks.has(r.opp) && teamTasks.get(r.opp).state!=='Resuelta';
function pvDrill(status='',pending=false) {
  pvSelected=status; pvPending=pending; pvPage=0; render();
}
const pvCombined='Validados + admitidos';
function pvShowCases(status){
  if(page!=='postventa')go('postventa');
  pvDrill(status);
  document.getElementById('pv-list').focus();
}
const pvPercent=(n,total)=>(total?100*n/total:0).toFixed(1)+'%';
function pvAdmission(rows){
  const admitted=rows.filter(r=>pvStatus(r)==='Admitido').length;
  const validated=rows.filter(r=>pvStatus(r)==='Validado').length;
  const indicators=[
    [pvCombined,pvCombined,admitted+validated,fmt(validated)+' validados + '+fmt(admitted)+' admitidos'],
    ['Admitido','Avance de admitidos',admitted,fmt(admitted)+' admitidos']
  ].map(([key,label,n,detail])=>`<button class="pv-tile pv-kpi" data-tone="${key===pvCombined?'blue':'green'}" aria-pressed="${page==='postventa'&&pvSelected===key}" onclick="pvShowCases('${key}')"><span>${label}</span><strong>${pvPercent(n,rows.length)}</strong><small>${detail} de ${fmt(rows.length)} alumnos</small></button>`).join('');
  return panel('Avance de admisión',fmt(rows.length)+' alumnos en la base',`<div class="pv-kpis">${indicators}</div>`);
}
function pvReport(){
  const base=pvRows();
  const campus=role==='director'?'ECATEPEC':pvCampus;
  const rows=base.filter(r=>!campus || r.campus===campus);
  const statuses=rows.some(r=>pvStatus(r)==='Sin clasificar')?[...pvStatuses,'Sin clasificar']:pvStatuses;
  const selector=role==='director'?'':`<label class="field">Campus<select onchange="pvCampus=this.value;pvPage=0;render()"><option value="">Todos los campus</option>${[...new Set(base.map(r=>r.campus))].sort().map(c=>`<option ${campus===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label>`;
  const countsByStatus = new Map();
  for(const r of rows){
    const status=pvStatus(r);
    countsByStatus.set(status,(countsByStatus.get(status)||0)+1);
  }
  const count=s=>countsByStatus.get(s)||0;
  const ordered=['Validado','Admitido',...statuses.filter(s=>!['Validado','Admitido'].includes(s))];
  const tones={Validado:"blue",Admitido:"green",Ilocalizable:"amber","En riesgo de baja":"amber",Baja:"rose"};
  const tiles=ordered.map(s=>`<button class="pv-tile" data-tone="${tones[s]||'neutral'}" aria-pressed="${pvSelected===s}" onclick="pvShowCases('${s}')"><span>${s}</span><strong>${fmt(count(s))}</strong><small>${pvPercent(count(s),rows.length)}</small></button>`).join('');
  const selected=rows.filter(r=>{
    const status=pvStatus(r);
    const match=pvSelected===pvCombined?['Admitido','Validado'].includes(status):!pvSelected||status===pvSelected;
    return match && (!pvPending||pvNeedsReview(r));
  });
  const listFilter=`<label class="field">Filtrar por estatus<select onchange="pvShowCases(this.value)"><option value="">Todos los estatus</option>${[pvCombined,...ordered].map(s=>`<option ${pvSelected===s?'selected':''}>${s}</option>`).join('')}</select></label>`;
  const pages=Math.max(1,Math.ceil(selected.length/12));
  pvPage=Math.min(pvPage,pages-1);
  const table=selected.length?`<div class="tablebox"><table><thead><tr><th>Alumno / Matrícula</th><th>Campus</th><th>Estatus de Postventa</th><th>Seguimiento</th><th></th></tr></thead><tbody>${selected.slice(pvPage*12,pvPage*12+12).map(r=>`<tr><td><b>${esc(r.name)}</b><br>${esc(r.id)}</td><td>${esc(r.campus)}</td><td>${esc(pvStatus(r))}</td><td>${teamTasks.get(r.opp)?.state || 'Sin avisos'}</td><td>${btn('Ver caso',`pvCase(${esc(jsarg(r.opp))})`,'small')}</td></tr>`).join('')}</tbody></table></div><div class="actions">${pvPage?btn('Anterior','pvPage--;render()','small'):''}<span>Página ${pvPage+1} de ${pages}</span>${pvPage+1<pages?btn('Siguiente','pvPage++;render()','small'):''}</div>`:'<p>Sin alumnos para esta selección.</p>';
  return title('Postventa por campus',campus||'Todos los campus',selector)+pvAdmission(rows)+panel('Estatus de Postventa',fmt(rows.length)+' alumnos · Selecciona un estatus para consultar los casos.',`<div class="pv-grid">${tiles}</div>`)+'<div id="pv-list" tabindex="-1">'+panel(pvPending?'Avisos pendientes de Postventa':pvSelected||'Todos los alumnos',fmt(selected.length)+(selected.length===1?' caso':' casos'),listFilter+table,`<div class="actions">${btn('Ver todos','pvDrill()','small')}${btn('Avisos pendientes · '+rows.filter(pvNeedsReview).length,"pvDrill('',true)",'small')}</div>`)+'</div>';
}
function pvCase(opp){
  const r=pvRows().find(x=>x.opp===opp);
  if(!r||!allow('postventa'))return;
  const task=teamTasks.get(opp);
  const history=pvThread(r).filter(e=>role!=='director'||!e.internal).map(e=>`<p><b>${esc(e.kind)}</b> · ${role==='director'?(e.kind==='Aviso de campus'?'Campus':'Postventa'):esc(e.actor)} · ${esc(dateMX(e.at))}<br>${esc(e.text)}</p>`).join('');
  const director=role==='director';
  showModal('Seguimiento de Postventa',`<h3>${esc(r.name)}</h3><p>${esc(r.id)} · ${esc(r.campus)}</p><div class="callout">Inscripción: ${esc(r.status)} · Postventa: ${esc(pvStatus(r))}</div>${task?`<p><b>${esc(task.folio)}</b> · ${esc(task.state)}</p>`:''}${history||'<p>Sin avisos del campus.</p>'}${director?'<label class="field">¿Qué confirmó el campus?<textarea id="pvNote" maxlength="500" rows="3"></textarea></label>':''}`,director?btn('Avisar a Postventa',`sendCampusNotice(${esc(jsarg(opp))})`,'primary'):task?btn('Gestionar tarea',`go('board');openTask(${esc(jsarg(opp))})`,'primary'):btn('Cerrar','closeModal()'));
}
const pvHome=home;
home=function(){
  const html=pvHome();
  if(role!=='director')return html;
  const rows=pvRows(), count=rows.filter(r=>pvStatus(r)==='Ilocalizable').length;
  return html.replace('<section class="panel hero6">','<div class="mobile-att"><button class="btn primary" onclick="mobileSearch()">Buscar alumno para asistencia</button></div>'+pvAdmission(rows)+panel('Postventa de mi campus',fmt(count)+(count===1?' alumno ilocalizable':' alumnos ilocalizables')+' · Ecatepec',btn('Ver ilocalizables',"go('postventa');pvDrill('Ilocalizable')",'primary')+' '+btn('Ver todos los estatus',"go('postventa');pvDrill()"))+'<section class="panel hero6">');
};
