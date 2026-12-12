'use strict';
const $=s=>document.querySelector(s);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const categories=['Phishing','Identita','Soukromí','Malware','AI a média','Manipulace','Sítě','Incidenty'];
const read=(key,fallback)=>{try{return JSON.parse(sessionStorage.getItem('kyberstit-'+key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{sessionStorage.setItem('kyberstit-'+key,JSON.stringify(value));}catch{notify('Prohlížeč nepovoluje uchovat průběh. Nezavírej tuto stránku; soukromé odkazy si bezpečně ulož.');}};
let practice=read('practice',{score:5,answers:{}}),rooms=read('rooms',[]),player=read('player',null),activeRoom=rooms[0]||null,currentView='play',roomState=null,renderedTask='',busy=false,teacherSignature='';
const apiBase=typeof KYBERSTIT_API==='string'?KYBERSTIT_API.replace(/\/$/,''):'';
let apiAvailable=false,playerSignature='';
const fragments=new URLSearchParams(location.hash.slice(1));
if(/^[a-f0-9]{16}$/.test(fragments.get('room')||'')&&/^[a-f0-9]{40}$/.test(fragments.get('key')||'')){
 const session={id:fragments.get('room'),key:fragments.get('key')};
 if(fragments.get('role')==='teacher'){rooms=[session,...rooms.filter(r=>r.id!==session.id)].slice(0,10);activeRoom=session;save('rooms',rooms);currentView='teacher';}
 else {player=session;save('player',player);}
 history.replaceState(null,'',location.pathname+location.search); // token není v historii ani referreru
}
function notify(text){$('#notice').textContent=text;$('#notice').hidden=false;}
async function api(path,method='GET',body,key){
 const headers={};if(body!==undefined)headers['Content-Type']='application/json';if(key)headers.Authorization='Bearer '+key;
 let response;
 try{response=await fetch(apiBase+'/api/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(12000)});}catch{throw Error('Spojení se serverem není dostupné. Zkus akci znovu; stejná odpověď se nezapočítá dvakrát.');}
 let data;try{data=await response.json();}catch{throw Error('Společná hra na této adrese zatím není připojená k serveru. Trénink funguje samostatně.');}
 if(!response.ok)throw Error(data.error||'Server odmítl požadavek.');return data;
}
function view(name){currentView=name;for(const v of ['play','teacher']){$('#'+v+'-view').hidden=v!==name;const b=$('#nav-'+v);b.classList.toggle('active',v===name);if(v===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}if(name==='teacher'){renderRoomTabs();refreshTeacher();} }
for(const name of ['play','teacher'])$('#nav-'+name).onclick=()=>view(name);
$('#teacher-cta').onclick=()=>view('teacher');
$('#large-font').onclick=()=>{const large=document.documentElement.classList.toggle('large-font');$('#large-font').setAttribute('aria-pressed',String(large));};
categories.forEach((c,i)=>$('#category').add(new Option(c,String(i))));
function populateCards(){const filter=$('#category').value,selected=$('#card').value;$('#card').replaceChildren();questions.filter(q=>filter==='all'||String(q.cat)===filter).forEach(q=>$('#card').add(new Option(String(q.id).padStart(2,'0')+' · '+q.title,String(q.id))));if([...$('#card').options].some(o=>o.value===selected))$('#card').value=selected;}
populateCards();
const initial=new URLSearchParams(location.search).get('q');
if(initial!==null){if(/^\d+$/.test(initial)&&Number(initial)>=1&&Number(initial)<=40)$('#card').value=String(Number(initial));else notify('Neplatné číslo karty. Vyber misi 1–40.');}
const savedLevel=read('level','0');$('#level').value=['0','1'].includes(savedLevel)?savedLevel:'0';
$('#category').onchange=()=>{populateCards();showPractice();};
$('#card').onchange=()=>{const u=new URL(location.href);u.searchParams.set('q',$('#card').value);history.replaceState(null,'',u);showPractice();};
$('#level').onchange=()=>{save('level',$('#level').value);showPractice();};
$('#reset-practice').onclick=()=>{practice={score:5,answers:{}};save('practice',practice);showPractice();};
function practiceScore(){$('#practice-score').textContent='Trénink: '+practice.score+' bodů · '+Object.keys(practice.answers).length+'/80';}
function taskHeading(q){$('.mission').dataset.category=String(q.cat);$('#topic').textContent=categories[q.cat];$('#mission-number').textContent='MISE '+String(q.id).padStart(2,'0')+' / 40';$('#mission-title').textContent=q.title;$('#objective').textContent=q.objective;renderSimulation($('#simulation'),q);$('#feedback').replaceChildren();}
function renderAnswers(options,onAnswer){$('#answers').replaceChildren();options.forEach((text,i)=>{const b=el('button',undefined,'answer');b.append(el('span',String.fromCharCode(65+i),'answer-letter'),el('span',text));b.onclick=()=>onAnswer(i,b);$('#answers').append(b);});}
function feedback(correct,answer,why,live=false){const f=$('#feedback');f.replaceChildren(el('strong',correct?'Bezpečné rozhodnutí · +2 body':'Zkus si zapamatovat bezpečný postup · −1 bod'),el('p','Správná odpověď: '+answer),el('p',why),el('p',live?'Body se přičetly do společné hry. Skóre neklesá pod nulu.':'Body jsou pouze v tomto tréninku. Každá otázka se započítá jednou; skóre neklesá pod nulu.','muted'));f.focus({preventScroll:true});}
function showPractice(){
 if(player&&roomState)return;
 renderedTask=''; const q=questions[Number($('#card').value)-1],level=Number($('#level').value),v=q.levels[level];taskHeading(q);$('#question').textContent=v.q;practiceScore();
 const key=q.id+':'+level,record=practice.answers[key];
 const opts=v.a.map((text,i)=>({text,i}));for(let i=2;i>0;i--){const j=Math.floor(Math.random()*(i+1));[opts[i],opts[j]]=[opts[j],opts[i]];}
 renderAnswers(opts.map(o=>o.text),(i,b)=>{if(practice.answers[key])return;const correct=opts[i].i===0;practice.score=Math.max(0,practice.score+(correct?2:-1));practice.answers[key]={correct};save('practice',practice);practiceScore();$('#answers').querySelectorAll('button').forEach(x=>x.disabled=true);b.classList.add(correct?'correct':'wrong');feedback(correct,v.a[0],q.why);});
 if(record){$('#answers').querySelectorAll('button').forEach(b=>b.disabled=true);feedback(record.correct,v.a[0],q.why);}
}
function eventText(e){if(!e)return 'Začínáte s 5 body. Hoďte kostkou.';const prefix='Hod '+e.dice+' · pole '+(e.position+1)+'. ';if(e.type==='mission')return prefix+(e.correct?'Správně, +2 body.':'Nesprávně, −1 bod.')+' '+e.explanation;if(e.type==='start')return prefix+'START: +1 bod za zastavení.';if(e.type==='protection')return prefix+'Ochrana '+e.protection+' je aktivní. Stejná ochrana se nesčítá.';return prefix+'Incident vyžaduje ochranu '+e.protection+'. '+(e.blocked?'Ochrana zabrala, bez ztráty.':e.delta+' body.');}
function joinLink(room,g){const u=new URL(location.pathname,location.origin);u.hash=new URLSearchParams({room:room.id,key:g.key}).toString();return u.href;}
async function copy(text){try{await navigator.clipboard.writeText(text);notify('Odkaz byl zkopírován. Předej ho pouze příslušné skupině.');}catch{notify('Kopírování prohlížeč nepovolil. Označ a zkopíruj zobrazený odkaz ručně.');}}
function renderRoomTabs(){const box=$('#room-tabs');box.replaceChildren();rooms.forEach((r,i)=>{const b=el('button','Hra '+(rooms.length-i)+' · '+r.id.slice(0,6),activeRoom?.id===r.id?'primary':'quiet');b.onclick=()=>{activeRoom=r;teacherSignature='';renderRoomTabs();refreshTeacher();};box.append(b);});}
async function refreshTeacher(){if(!activeRoom||currentView!=='teacher'||document.hidden)return;try{const room=await api('rooms/'+activeRoom.id+'/state','GET',undefined,activeRoom.key);if(activeRoom.id!==room.id)return;renderDashboard(room);$('#server-info').textContent='Připojeno. Přehled se aktualizuje každé 4 sekundy. Každá skupina má vlastní průběh a bodování.';}catch(e){$('#server-info').textContent=e.message;}}
function renderDashboard(room){
 const signature=JSON.stringify(room);if(signature===teacherSignature)return;teacherSignature=signature;
 const box=$('#dashboard');box.hidden=false;box.replaceChildren(el('h2','Přehled hry '+room.id.slice(0,6)),el('p',(room.closed?'Hra je ukončená. ':'Hra probíhá. ')+(room.level?'Pokročilá':'Základní (10+)')+' · '+room.rounds+' tahů · smazání '+new Date(room.expires).toLocaleString('cs-CZ')));
 const grid=el('div',undefined,'team-grid');
 room.groups.forEach(g=>{const c=el('section',undefined,'team-card');c.append(el('h3','Skupina '+g.id),el('div',g.score+' bodů','team-score'),el('p','Tah '+g.turn+'/'+room.rounds+' · pole '+(g.position+1)+(g.pending?' · řeší misi '+g.pending.q:'')),el('p','Ochrany: '+(g.protections.join(', ')||'zatím žádné')));const url=joinLink(room,g);const link=el('a',url,'address');link.href=url;link.target='_blank';link.rel='noopener noreferrer';c.append(link);const b=el('button','Kopírovat odkaz','quiet');b.onclick=()=>copy(url);c.append(b);if(typeof qrcode==='function'){const qr=qrcode(0,'M');qr.addData(url);qr.make();const holder=el('div');const svg=new DOMParser().parseFromString(qr.createSvgTag({cellSize:2,margin:8,scalable:true}),'image/svg+xml').documentElement;svg.setAttribute('width','150');svg.setAttribute('height','150');svg.setAttribute('role','img');svg.setAttribute('aria-label','QR pro skupinu '+g.id);holder.append(document.importNode(svg,true));c.append(holder);}const last=g.history.at(-1);c.append(el('p',eventText(last)));grid.append(c);});box.append(grid);
 const recovery=el('details');recovery.append(el('summary','Soukromý odkaz pro návrat průvodce'));const hostUrl=new URL(location.pathname,location.origin);hostUrl.hash=new URLSearchParams({room:room.id,key:activeRoom.key,role:'teacher'}).toString();recovery.append(el('p','Ulož si tento odkaz pro návrat po zavření prohlížeče. Nikdy ho nepředávej hráčům.','muted'),el('code',hostUrl.href,'address'));const copyHost=el('button','Kopírovat odkaz průvodce','quiet');copyHost.onclick=()=>copy(hostUrl.href);recovery.append(copyHost);box.append(recovery);
 const complete=room.groups.every(g=>g.turn>=room.rounds)||room.closed;
 if(complete){const sorted=[...room.groups].sort((a,b)=>b.score-a.score||b.protections.length-a.protections.length);const top=sorted[0];box.append(el('h3','Výsledek: '+sorted.filter(g=>g.score===top.score&&g.protections.length===top.protections.length).map(g=>'skupina '+g.id).join(' a ')),el('p','Při shodě bodů rozhoduje počet různých ochran; úplná shoda znamená společné vítězství.'));}
 const actions=el('div',undefined,'sim-actions');const exportButton=el('button','Exportovat anonymní výsledky');exportButton.onclick=()=>{const data={version:2,expires:room.expires,rounds:room.rounds,level:room.level,closed:room.closed,groups:room.groups.map(({id,score,position,turn,protections,history})=>({id,score,position,turn,protections,history:history.map(({nonce,...h})=>h)}))};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='kyberstit-vysledky.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};actions.append(exportButton);
 if(!room.closed){const close=el('button','Ukončit hru');close.onclick=async()=>{if(!confirm('Ukončit hru všem skupinám? Výsledky zůstanou dostupné do smazání.'))return;try{await api('rooms/'+room.id+'/close','POST',{},activeRoom.key);teacherSignature='';refreshTeacher();}catch(e){notify(e.message);}};actions.append(close);}
 const remove=el('button','Smazat místnost a výsledky','danger');remove.onclick=async()=>{if(!confirm('Trvale smazat tuto místnost a výsledky? Předem si stáhni export.'))return;try{await api('rooms/'+room.id+'/delete','POST',{},activeRoom.key);rooms=rooms.filter(r=>r.id!==room.id);save('rooms',rooms);activeRoom=rooms[0]||null;box.hidden=true;teacherSignature='';renderRoomTabs();refreshTeacher();}catch(e){notify(e.message);}};actions.append(remove);box.append(actions);
}
$('#create-room').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('#create-button').disabled=true;try{const room=await api('rooms','POST',{groups:Number($('#groups').value),rounds:Number($('#rounds').value),level:Number($('#room-level').value)});const saved={id:room.id,key:room.host};rooms=[saved,...rooms].slice(0,10);save('rooms',rooms);activeRoom=saved;teacherSignature='';renderRoomTabs();renderDashboard(room);$('#server-info').textContent='Hra založena. Předej každé skupině její soukromý odkaz nebo QR kód. Tento panel průvodce si nech otevřený.';}catch(e){notify(e.message);}finally{busy=false;$('#create-button').disabled=!apiAvailable;}};
async function refreshPlayer(){if(!player||document.hidden||busy)return;try{const room=await api('rooms/'+player.id+'/state','GET',undefined,player.key);roomState=room;renderPlayer(room);}catch(e){notify(e.message);}}
function renderPlayer(room){
 document.body.classList.add('in-room');
 const signature=JSON.stringify(room);if(signature===playerSignature)return;playerSignature=signature;
 const g=room.group;$('#live-panel').hidden=false;$('#practice-score').hidden=true;$('#reset-practice').hidden=true;for(const id of ['level','category','card'])$('#'+id).disabled=true;
 const box=$('#live-panel');box.replaceChildren();const row=el('div',undefined,'form-row');row.append(el('strong','Skupina '+g.id+' · '+g.score+' bodů'),el('span','Tah '+g.turn+'/'+room.rounds+' · pole '+(g.position+1)));box.append(row);
 const board=el('div',undefined,'mini-board');board.setAttribute('aria-label','Aktuální pole '+(g.position+1)+' z 36');for(let i=0;i<36;i++)board.append(el('span',String(i+1),i===g.position?'here':''));box.append(board);
 const last=g.history.at(-1);box.append(el('p',eventText(last)));box.append(el('p','Ochrany: '+(g.protections.join(', ')||'zatím žádné')));
 if(room.closed||g.turn>=room.rounds)box.append(el('h2','Hotovo! Výsledek: '+g.score+' bodů.'));
 else if(!g.pending){const roll=el('button','Hodit kostkou a zahájit tah','primary');roll.onclick=async()=>{if(busy)return;busy=true;roll.disabled=true;try{roomState=await api('rooms/'+player.id+'/roll','POST',{expectedTurn:g.turn},player.key);renderPlayer(roomState);}catch(e){notify(e.message);}finally{busy=false;if(roll.isConnected)roll.disabled=false;}};box.append(roll);}
 else box.append(el('p','Padlo '+g.pending.event.dice+'. Vyřešte přidělenou misi níže. Body započítá server.'));
 const leave=el('button','Opustit společnou hru','quiet');leave.onclick=()=>{if(!confirm('Opustit společnou hru? Pro návrat použij odkaz od průvodce.'))return;player=null;roomState=null;document.body.classList.remove('in-room');save('player',null);$('#live-panel').hidden=true;for(const id of ['level','category','card'])$('#'+id).disabled=false;$('#practice-score').hidden=false;$('#reset-practice').hidden=false;showPractice();};box.append(leave);
 const pending=g.pending;
 if(pending){
   if(renderedTask===pending.nonce)return;renderedTask=pending.nonce;const q=questions.find(q=>q.id===pending.q);$('#category').value='all';populateCards();$('#card').value=String(q.id);$('#level').value=String(room.level);taskHeading(q);$('#question').textContent=pending.question;
   renderAnswers(pending.options,async(choice,b)=>{if(busy)return;busy=true;$('#answers').querySelectorAll('button').forEach(x=>x.disabled=true);try{const result=await api('rooms/'+player.id+'/answer','POST',{nonce:pending.nonce,choice},player.key);const event=result.group.history.find(e=>e.nonce===pending.nonce);roomState=result;renderedTask='';renderPlayer(result);if(event){b.classList.add(event.correct?'correct':'wrong');feedback(event.correct,event.answer,event.explanation,true);}}catch(e){notify(e.message);$('#answers').querySelectorAll('button').forEach(x=>x.disabled=false);}finally{busy=false;}});
 }else if(renderedTask){renderedTask='';$('#answers').querySelectorAll('button').forEach(b=>b.disabled=true);}
 else if(!last||last.type!=='mission'){const q=questions[0];taskHeading(q);$('#question').textContent='Nejdřív hoďte kostkou v panelu skupiny.';$('#answers').replaceChildren();}
}
showPractice();view(currentView);refreshPlayer();
api('health').then(data=>{apiAvailable=data.ok===true;$('#server-info').textContent='Server společných her je dostupný. Každá místnost je oddělená a má platnost 24 hodin.';$('#create-button').disabled=!apiAvailable;}).catch(()=>{$('#server-info').textContent='Na této adrese funguje samostatný trénink. Pro společné hry je potřeba připojený server Cloudflare.';$('#create-button').disabled=true;});
setInterval(()=>{refreshTeacher();refreshPlayer();},4000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshTeacher();refreshPlayer();}});
