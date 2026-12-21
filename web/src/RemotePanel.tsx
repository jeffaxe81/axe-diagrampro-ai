import React,{useEffect,useRef,useState} from 'react';
import {beginLogin,finishLogin,oidcAvailable,refreshSession,federatedLogoutUrl,type AuthenticatedSession} from './oidc';
import {clearRemoteSession,remoteListProjects,fetchRemoteDiagramList,remoteGetDiagram,remoteCreateProject,remoteCreateDiagram,remoteSaveRevision,remoteGetRevision,type RemoteProject,type RemoteDiagram} from './remote';
import {valid,type Diagram} from './model';
import {AiPanel} from './AiPanel';

const PREFIX='axe-diagram:remote-pending:';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Pending={id:string;organizationId:string;subject:string;diagramId:string;projectId:string;expectedRevision:number;createdAt:string;diagram:Diagram};
type Binding={id:string;projectId:string;revision:number;generation:number;baseline:string};
const CREATE_PREFIX='axe-diagram:remote-create:';
type Creation={id:string;organizationId:string;subject:string;kind:'project'|'diagram';name:string;projectId?:string;diagram?:Diagram};
function parseCreation(raw:string,key:string):Creation{
 if(new Blob([raw]).size>=5000000)throw Error('Criação pendente muito grande');
 const c=JSON.parse(raw) as Creation;
 if(!c||typeof c.id!=='string'||!UUID.test(c.id)||key!==CREATE_PREFIX+c.id||typeof c.organizationId!=='string'||!UUID.test(c.organizationId)||typeof c.subject!=='string'||!c.subject||typeof c.name!=='string'||!c.name.trim()||c.name.length>200||(c.kind!=='project'&&c.kind!=='diagram')||(c.kind==='diagram'&&(typeof c.projectId!=='string'||!UUID.test(c.projectId)||!valid(c.diagram))))throw Error('Criação pendente inválida');
 return c;
}
function creationList(s:AuthenticatedSession):Creation[]{
 const list:Creation[]=[];
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);if(!key?.startsWith(CREATE_PREFIX))continue;
  const raw=localStorage.getItem(key);if(raw===null)continue;
  try{const c=parseCreation(raw,key);if(c.subject===s.subject&&c.organizationId.toLowerCase()===s.organizationId.toLowerCase())list.push(c)}catch{/* preserve malformed records */}
 }
 return list;
}
function mergeIndependent(base:Diagram,local:Diagram,remote:Diagram):Diagram{
 function merge<T extends {id:string}>(b:T[],l:T[],r:T[]):T[]{
  const bm=new Map(b.map(x=>[x.id,x])),lm=new Map(l.map(x=>[x.id,x])),rm=new Map(r.map(x=>[x.id,x]));
  const equal=(a:T|undefined,z:T|undefined)=>a===undefined||z===undefined?a===z:canonical(a)===canonical(z);
  for(const side of [l,r]){
   const present=new Set(side.map(x=>x.id));
   if(canonical(side.filter(x=>bm.has(x.id)).map(x=>x.id))!==canonical(b.filter(x=>present.has(x.id)).map(x=>x.id)))throw Error('Ordem modificada; resolva manualmente');
   let added=false;for(const item of side){if(!bm.has(item.id))added=true;else if(added)throw Error('Inserção intermediária; resolva manualmente')}
  }
  const out:T[]=[];
  for(const id of new Set([...r.map(x=>x.id),...l.map(x=>x.id),...b.map(x=>x.id)])){
   const before=bm.get(id),left=lm.get(id),right=rm.get(id);
   const chosen=equal(left,before)?right:equal(right,before)||equal(left,right)?left:undefined;
   if(chosen===undefined&&!equal(left,before)&&!equal(right,before)&&!equal(left,right))throw Error('Alterações concorrentes no mesmo objeto ou conexão: '+id);
   if(chosen!==undefined)out.push(chosen);
  }
  return out;
 }
 const merged={nodes:merge(base.nodes,local.nodes,remote.nodes),edges:merge(base.edges,local.edges,remote.edges)};
 if(!valid(merged))throw Error('A mesclagem produziria referências inválidas');
 return merged;
}
type Props={generation:number;getGeneration:()=>number;readEditor:()=>string;loadEditor:(raw:string)=>boolean};
function canonical(value:unknown):string{
 const serialized=JSON.stringify(value,(_key,v:unknown)=>{
  if(v===null||typeof v!=='object'||Array.isArray(v))return v;
  return Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0));
 });
 if(typeof serialized!=='string')throw Error('Conteúdo inválido');return serialized;
}
function editorDiagram(raw:string):Diagram{if(new Blob([raw]).size>=5000000)throw Error('Diagrama muito grande');const d:unknown=JSON.parse(raw);if(!valid(d))throw Error('Diagrama inválido');return {nodes:d.nodes,edges:d.edges}}
function parsePending(raw:string,key:string):Pending{
 if(new Blob([raw]).size>=5000000)throw Error('Pendência grande demais');
 const p=JSON.parse(raw) as Pending;
 if(!p||typeof p.id!=='string'||!UUID.test(p.id)||key!==PREFIX+p.id||typeof p.organizationId!=='string'||!UUID.test(p.organizationId)||typeof p.subject!=='string'||!p.subject||typeof p.diagramId!=='string'||!UUID.test(p.diagramId)||typeof p.projectId!=='string'||!UUID.test(p.projectId)||!Number.isInteger(p.expectedRevision)||p.expectedRevision<1||p.expectedRevision>=2147483647||typeof p.createdAt!=='string'||!Number.isFinite(Date.parse(p.createdAt))||!valid(p.diagram))throw Error('Pendência inválida');
 return p;
}
const sameOwner=(p:Pending,s:AuthenticatedSession)=>p.subject===s.subject&&p.organizationId.toLowerCase()===s.organizationId.toLowerCase();
function pendingList(s:AuthenticatedSession):Pending[]{
 const list:Pending[]=[];
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);if(!key?.startsWith(PREFIX))continue;
  const raw=localStorage.getItem(key);if(raw===null)continue;
  try{const p=parsePending(raw,key);if(sameOwner(p,s))list.push(p)}catch{/* preserve malformed records */}
 }
 return list.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
function lockName(s:AuthenticatedSession,id:string){return 'axe-diagram-remote:'+s.organizationId.toLowerCase()+':'+id.toLowerCase()}
export function RemotePanel(props:Props){
 const [session,setSession]=useState<AuthenticatedSession|null>(null),sessionRef=useRef<AuthenticatedSession|null>(null);
 const [org,setOrg]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),busyRef=useRef(false),operation=useRef<AbortController|null>(null);
 const [online,setOnline]=useState(navigator.onLine),[projects,setProjects]=useState<RemoteProject[]>([]),[projectId,setProjectId]=useState('');
 const [diagrams,setDiagrams]=useState<RemoteDiagram[]>([]),[diagramId,setDiagramId]=useState('');
 const [binding,setBinding]=useState<Binding|null>(null),[pending,setPending]=useState<Pending[]>([]),[pendingId,setPendingId]=useState('');
 const chosen=pending.find(p=>p.id===pendingId);
 const [creations,setCreations]=useState<Creation[]>([]),[creationId,setCreationId]=useState('');const chosenCreation=creations.find(c=>c.id===creationId);
 const [autoSync,setAutoSync]=useState(false),refreshAttempt=useRef<AuthenticatedSession|null>(null);
 function refreshPending(s:AuthenticatedSession){if(sessionRef.current===s){setPending(pendingList(s));setCreations(creationList(s))}}
 function signOut(message:string){
  operation.current?.abort();sessionRef.current=null;setSession(null);clearRemoteSession();setProjects([]);setProjectId('');setDiagrams([]);setDiagramId('');setBinding(null);setPending([]);setPendingId('');setCreations([]);setCreationId('');setAutoSync(false);setStatus(message);
 }
 useEffect(()=>{
  let cancelled=false;
  void finishLogin().then(s=>{if(cancelled||!s)return;sessionRef.current=s;setSession(s);setOrg(s.organizationId);try{refreshPending(s);setStatus('Sessão validada pelo servidor; consulte os projetos')}catch{setStatus('Sessão validada; armazenamento local indisponível')}}).catch(()=>{if(!cancelled)setStatus('Login não concluído; confira a configuração e tente novamente')});
  return()=>{cancelled=true;operation.current?.abort()};
 },[]);
 useEffect(()=>{
  if(!session)return;
  const timeout=setTimeout(()=>{if(sessionRef.current===session)signOut('Sessão expirada; pendências locais preservadas')},Math.max(0,session.expiresAt-Date.now()));
  const storage=()=>{try{refreshPending(session)}catch{setStatus('Não foi possível listar pendências locais')}};
  window.addEventListener('storage',storage);return()=>{clearTimeout(timeout);window.removeEventListener('storage',storage)};
 },[session]);
 useEffect(()=>{
  const update=()=>{setOnline(navigator.onLine);setStatus(navigator.onLine?'Conexão disponível; reconcilie as pendências antes de reenviar':'Sem conexão; pendências locais preservadas')};
  window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)};
 },[]);
 function assertSession(s:AuthenticatedSession,signal:AbortSignal){if(signal.aborted||sessionRef.current!==s||s.expiresAt<=Date.now())throw Error('Sessão ou operação encerrada')}
 async function run(action:(s:AuthenticatedSession,signal:AbortSignal)=>Promise<void>,automatic=false){
  const s=sessionRef.current;if(!s||busyRef.current)return;
  if(s.expiresAt<=Date.now()){signOut('Sessão expirada');return}
  const ctrl=new AbortController();operation.current=ctrl;busyRef.current=true;setBusy(true);
  const timer=setTimeout(()=>ctrl.abort(),30000);
  try{await action(s,ctrl.signal)}
  catch(e){if(automatic)setAutoSync(false);if(sessionRef.current===s)setStatus(ctrl.signal.aborted?'Operação interrompida; consulte o servidor antes de reenviar':e instanceof TypeError?'Conexão indisponível; pendências preservadas':e instanceof DOMException?'Operação local indisponível; confira o armazenamento':e instanceof Error?e.message:'Operação não concluída')}
  finally{clearTimeout(timer);operation.current=null;busyRef.current=false;setBusy(false);if(sessionRef.current===s)try{refreshPending(s)}catch{/* recovery record remains on disk */}}
 }
 function renew(){
  const current=sessionRef.current;if(!current?.refreshToken||busyRef.current)return;
  refreshAttempt.current=current;
  void run(async(s,signal)=>{
   try{
    const next=await refreshSession(s,signal);assertSession(s,signal);
    sessionRef.current=next;setSession(next);refreshPending(next);setStatus('Sessão renovada');
   }catch{if(sessionRef.current===s)signOut('Renovação não confirmada; entre novamente. Pendências preservadas')}
  });
 }
 useEffect(()=>{
  if(!session?.refreshToken||busy||!online||refreshAttempt.current===session)return;
  const timer=setTimeout(renew,Math.max(500,session.refreshAt-Date.now()));
  return()=>clearTimeout(timer);
 },[session,busy,online]);
 function logoutFederated(){
  if(!confirm('Encerrar também a sessão Keycloak? Salve ou exporte alterações locais antes do redirecionamento.'))return;
  try{const url=federatedLogoutUrl();signOut('Sessão local encerrada; encaminhando ao Keycloak');location.assign(url)}
  catch{setStatus('Logout federado indisponível')}
 }
 function listProjects(){void run(async(s,signal)=>{const list=await remoteListProjects(s,signal);assertSession(s,signal);setProjects(list);setStatus('Projetos consultados')})}
 function selectRemoteProject(id:string){setProjectId(id);setDiagrams([]);setDiagramId('');setBinding(null);if(id)void run(async(s,signal)=>{const list=await fetchRemoteDiagramList(s,id,signal);assertSession(s,signal);setDiagrams(list);setStatus('Diagramas consultados')})}
 function listDiagrams(){if(projectId)void run(async(s,signal)=>{const list=await fetchRemoteDiagramList(s,projectId,signal);assertSession(s,signal);setDiagrams(list);setStatus('Diagramas consultados')})}
 function openRemote(){if(!diagramId)return;void run(async(s,signal)=>{
  const raw=props.readEditor(),generation=props.getGeneration();const remote=await remoteGetDiagram(s,diagramId,signal);assertSession(s,signal);
  if(remote.projectId.toLowerCase()!==projectId.toLowerCase()||props.getGeneration()!==generation||props.readEditor()!==raw)throw Error('Abertura cancelada: documento ou destino alterado');
  if(props.loadEditor(JSON.stringify(remote.content))){setBinding({id:remote.id,projectId:remote.projectId,revision:remote.revision,generation:props.getGeneration(),baseline:canonical(editorDiagram(props.readEditor()))});setStatus('Diagrama remoto aberto na revisão '+remote.revision)}
 })}
 async function sendCreation(s:AuthenticatedSession,signal:AbortSignal,c:Creation,raw:string){
  assertSession(s,signal);
  const key=CREATE_PREFIX+c.id;
  if(localStorage.getItem(key)!==raw)throw Error('Criação pendente alterada');
  if(c.kind==='project'){
   const id=await remoteCreateProject(s,c.name,c.id,signal);assertSession(s,signal);
   if(localStorage.getItem(key)!==raw)throw Error('Criação pendente alterada');
   localStorage.removeItem(key);setProjects(old=>[...old.filter(x=>x.id!==id),{id,name:c.name}]);setProjectId(id);setDiagrams([]);setDiagramId('');setBinding(null);setStatus('Projeto criado ou reconciliado');
  }else{
   if(!c.projectId||!c.diagram)throw Error('Criação de diagrama inválida');
   const remote=await remoteCreateDiagram(s,c.projectId,c.name,c.diagram,c.id,signal);assertSession(s,signal);
   if(remote.projectId.toLowerCase()!==c.projectId.toLowerCase()||localStorage.getItem(key)!==raw)throw Error('Resposta de criação inconclusiva');
   localStorage.removeItem(key);setProjectId(c.projectId);setDiagrams(old=>[...old.filter(d=>d.id!==remote.id&&d.projectId===c.projectId),remote]);setDiagramId(remote.id);setBinding(null);setStatus('Diagrama criado ou reconciliado; abra a revisão atual antes de editar');
  }
  setCreationId('');refreshPending(s);
 }
 async function enqueueCreation(s:AuthenticatedSession,signal:AbortSignal,c:Creation){
  if(!navigator.locks)throw Error('Criação segura exige Web Locks');
  await navigator.locks.request('axe-diagram-create:'+s.organizationId.toLowerCase(),{mode:'exclusive',signal},async()=>{
   assertSession(s,signal);
   if(creationList(s).some(item=>item.kind===c.kind))throw Error('Reconcilie a criação pendente antes de iniciar outra');
   const key=CREATE_PREFIX+c.id,raw=JSON.stringify(c);parseCreation(raw,key);
   if(localStorage.getItem(key)!==null)throw Error('Identificador de criação já existe');
   localStorage.setItem(key,raw);refreshPending(s);setCreationId(c.id);
   if(!navigator.onLine){setStatus('Criação registrada para envio posterior');return}
   await sendCreation(s,signal,c,raw);
  });
 }
 function createRemoteProject(){const name=window.prompt('Nome do novo projeto remoto')?.trim();if(!name)return;
  void run(async(s,signal)=>enqueueCreation(s,signal,{id:crypto.randomUUID(),organizationId:s.organizationId,subject:s.subject,kind:'project',name}));
 }
 function publishDiagram(){
  if(!projectId)return;const name=window.prompt('Nome do diagrama a publicar')?.trim();if(!name)return;
  void run(async(s,signal)=>{
   const diagram=editorDiagram(props.readEditor());
   if(!confirm('Criar um novo diagrama remoto com o conteúdo atual?'))return;
   await enqueueCreation(s,signal,{id:crypto.randomUUID(),organizationId:s.organizationId,subject:s.subject,kind:'diagram',name,projectId,diagram});
  });
 }
 function retryCreation(){
  if(!chosenCreation)return;void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Criação segura exige Web Locks');
   await navigator.locks.request('axe-diagram-create:'+s.organizationId.toLowerCase(),{mode:'exclusive',signal},async()=>{
    assertSession(s,signal);
    const key=CREATE_PREFIX+chosenCreation.id,raw=localStorage.getItem(key);if(raw===null)throw Error('Criação pendente não encontrada');
    const c=parseCreation(raw,key);if(c.subject!==s.subject||c.organizationId.toLowerCase()!==s.organizationId.toLowerCase())throw Error('Criação de outra identidade');
    await sendCreation(s,signal,c,raw);
   });
  });
 }
 function discardCreation(){
  if(!chosenCreation)return;void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Operação exige Web Locks');
   const key=CREATE_PREFIX+chosenCreation.id,expected=localStorage.getItem(key);if(expected===null)return;
   const c=parseCreation(expected,key);
   if(c.subject!==s.subject||c.organizationId.toLowerCase()!==s.organizationId.toLowerCase()||!confirm('Descartar a solicitação local? Consulte o servidor; o projeto ou diagrama pode já ter sido criado.'))return;
   await navigator.locks.request('axe-diagram-create:'+s.organizationId.toLowerCase(),{mode:'exclusive',signal},()=>{
    assertSession(s,signal);if(localStorage.getItem(key)!==expected)throw Error('Solicitação alterada');
    localStorage.removeItem(key);setCreationId('');setStatus('Solicitação descartada localmente');
   });
  });
 }
 function exportCreation(){
  if(!chosenCreation?.diagram)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(chosenCreation.diagram)],{type:'application/json'}));
  try{const a=document.createElement('a');a.href=url;a.download='criacao-'+chosenCreation.id+'.json';a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
 }
 async function acknowledge(s:AuthenticatedSession,signal:AbortSignal,p:Pending,remote:RemoteDiagram,expectedRaw:string){
  assertSession(s,signal);
  const key=PREFIX+p.id;
  if(remote.id.toLowerCase()!==p.diagramId.toLowerCase()||remote.projectId.toLowerCase()!==p.projectId.toLowerCase()||canonical(remote.content)!==canonical(p.diagram))throw Error('Resposta inconclusiva; pendência preservada');
  if(localStorage.getItem(key)!==expectedRaw)throw Error('Pendência alterada por outro contexto');
  localStorage.removeItem(key);
  setBinding(old=>old&&old.id===p.diagramId&&old.revision===p.expectedRevision?{...old,revision:remote.revision,baseline:canonical(remote.content)}:old);
  setDiagrams(old=>old.map(d=>d.id===remote.id?remote:d));
  setPendingId('');refreshPending(s);setStatus('Conteúdo reconciliado na revisão '+remote.revision);
 }
 function saveRemote(automatic=false){
  if(!binding)return;
  void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Sincronização exige Web Locks');
   const bound=binding;if(bound.generation!==props.getGeneration())throw Error('Documento substituído; abra o destino remoto novamente');
   const data=editorDiagram(props.readEditor());if(canonical(data)===bound.baseline){if(!automatic)setStatus('Nenhuma alteração remota para salvar');return}if(!automatic&&!confirm('Salvar uma revisão no diagrama remoto aberto?'))return;
   await navigator.locks.request(lockName(s,bound.id),{mode:'exclusive',signal},async()=>{
    assertSession(s,signal);
    if(bound.generation!==props.getGeneration()||canonical(editorDiagram(props.readEditor()))!==canonical(data))throw Error('Editor alterado durante a espera');
    if(pendingList(s).some(p=>p.diagramId.toLowerCase()===bound.id.toLowerCase()))throw Error('Reconcilie a pendência existente antes de criar outra');
    const p:Pending={id:crypto.randomUUID(),organizationId:s.organizationId,subject:s.subject,diagramId:bound.id,projectId:bound.projectId,expectedRevision:bound.revision,createdAt:new Date().toISOString(),diagram:data};
    const key=PREFIX+p.id,raw=JSON.stringify(p);parsePending(raw,key);
    if(localStorage.getItem(key)!==null)throw Error('Identificador de pendência já existe');
    localStorage.setItem(key,raw);refreshPending(s);setPendingId(p.id);
    if(!navigator.onLine){setStatus('Edição registrada para sincronização após reconexão');return}
    const remote=await remoteSaveRevision(s,p.diagramId,p.expectedRevision,p.diagram,signal);
    await acknowledge(s,signal,p,remote,raw);
   });
  },automatic);
 }
 function reconcile(automatic=false,selected?:Pending){
  const item=selected??chosen;if(!item)return;
  void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Reconciliação exige Web Locks');
   await navigator.locks.request(lockName(s,item.diagramId),{mode:'exclusive',signal},async()=>{
    assertSession(s,signal);const key=PREFIX+item.id,raw=localStorage.getItem(key);if(raw===null)throw Error('Pendência não encontrada');
    const p=parsePending(raw,key);if(!sameOwner(p,s))throw Error('Pendência pertence a outra sessão');
    const remote=await remoteGetDiagram(s,p.diagramId,signal);assertSession(s,signal);
    if(remote.projectId.toLowerCase()!==p.projectId.toLowerCase())throw Error('Destino remoto não corresponde à pendência');
    if(canonical(remote.content)===canonical(p.diagram)){await acknowledge(s,signal,p,remote,raw);return}
    if(remote.revision!==p.expectedRevision){if(automatic)setAutoSync(false);setStatus('Conflito: servidor na revisão '+remote.revision+', edição local baseada na '+p.expectedRevision+'. Exporte ou abra a pendência para recuperar a edição; nenhuma sobrescrita automática.');return}
    if(!automatic&&!confirm('O servidor ainda está na revisão esperada. Reenviar a edição pendente?'))return;
    const saved=await remoteSaveRevision(s,p.diagramId,p.expectedRevision,p.diagram,signal);await acknowledge(s,signal,p,saved,raw);
   });
  },automatic);
 }
 useEffect(()=>{
  if(!autoSync||!session||busy)return;
  if(online&&pending.length){const timer=setTimeout(()=>reconcile(true,pending[0]),2000);return()=>clearTimeout(timer)}
  if(!binding||binding.generation!==props.generation||pending.some(x=>x.diagramId===binding.id))return;
  let changed=false;try{changed=canonical(editorDiagram(props.readEditor()))!==binding.baseline}catch{/* editing gesture in progress */}
  if(!changed)return;
  const timer=setTimeout(()=>saveRemote(true),30000);return()=>clearTimeout(timer);
 },[autoSync,session,busy,online,pending,binding,props.generation,props.readEditor]);
 function reapplyPending(){
  if(!chosen)return;
  void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Reconciliação exige Web Locks');
   await navigator.locks.request(lockName(s,chosen.diagramId),{mode:'exclusive',signal},async()=>{
    assertSession(s,signal);const key=PREFIX+chosen.id,raw=localStorage.getItem(key);if(raw===null)throw Error('Pendência não encontrada');
    const p=parsePending(raw,key);if(!sameOwner(p,s))throw Error('Pendência pertence a outra sessão');
    const remote=await remoteGetDiagram(s,p.diagramId,signal);assertSession(s,signal);
    if(remote.projectId.toLowerCase()!==p.projectId.toLowerCase())throw Error('Destino remoto incompatível');
    if(canonical(remote.content)===canonical(p.diagram)){await acknowledge(s,signal,p,remote,raw);return}
    if(remote.revision===p.expectedRevision){setStatus('Não há conflito de revisão; use Reconciliar pendência');return}
    if(!confirm('Conflito na revisão '+remote.revision+'. Criar uma NOVA revisão com toda a edição local pendente? A versão remota atual ficará no histórico. Não há mesclagem automática.'))return;
    if(localStorage.getItem(key)!==raw)throw Error('Pendência mudou durante a espera');
    const rebased={...p,expectedRevision:remote.revision};const rebasedRaw=JSON.stringify(rebased);parsePending(rebasedRaw,key);
    localStorage.setItem(key,rebasedRaw);
    const saved=await remoteSaveRevision(s,p.diagramId,rebased.expectedRevision,rebased.diagram,signal);
    await acknowledge(s,signal,rebased,saved,rebasedRaw);setBinding(null);
   });
  });
 }
 function mergePending(){
  if(!chosen)return;void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Mesclagem exige Web Locks');
   await navigator.locks.request(lockName(s,chosen.diagramId),{mode:'exclusive',signal},async()=>{
    assertSession(s,signal);const key=PREFIX+chosen.id,raw=localStorage.getItem(key);if(raw===null)throw Error('Pendência não encontrada');
    const p=parsePending(raw,key);if(!sameOwner(p,s))throw Error('Pendência de outra sessão');
    const remote=await remoteGetDiagram(s,p.diagramId,signal);assertSession(s,signal);
    if(remote.projectId.toLowerCase()!==p.projectId.toLowerCase())throw Error('Destino incompatível');
    if(canonical(remote.content)===canonical(p.diagram)){await acknowledge(s,signal,p,remote,raw);return}
    if(remote.revision===p.expectedRevision)throw Error('Não há conflito; reconcilie a pendência');
    const base=await remoteGetRevision(s,p.diagramId,p.expectedRevision,signal);assertSession(s,signal);
    const merged=mergeIndependent(base.content,p.diagram,remote.content);
    if(!confirm('Mesclar mudanças independentes e criar uma nova revisão? Alterações incompatíveis são bloqueadas.'))return;
    if(localStorage.getItem(key)!==raw)throw Error('Pendência alterada');
    const next={...p,expectedRevision:remote.revision,diagram:merged},nextRaw=JSON.stringify(next);parsePending(nextRaw,key);
    localStorage.setItem(key,nextRaw);const saved=await remoteSaveRevision(s,next.diagramId,next.expectedRevision,next.diagram,signal);
    await acknowledge(s,signal,next,saved,nextRaw);setBinding(null);
   });
  });
 }
 function exportPending(){if(!chosen)return;const url=URL.createObjectURL(new Blob([JSON.stringify(chosen.diagram)],{type:'application/json'}));try{const a=document.createElement('a');a.href=url;a.download='pendencia-'+chosen.id+'.json';a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}}
 function discardPending(){
  if(!chosen)return;void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Exclusão de pendência exige Web Locks');
   const key=PREFIX+chosen.id,expected=localStorage.getItem(key);if(expected===null)return;
   const p=parsePending(expected,key);if(!sameOwner(p,s)||!confirm('Descartar a edição pendente local? Exporte-a antes. Isso não desfaz gravações no servidor.'))return;
   await navigator.locks.request(lockName(s,p.diagramId),{mode:'exclusive',signal},()=>{assertSession(s,signal);if(localStorage.getItem(key)!==expected)throw Error('Pendência alterada');localStorage.removeItem(key);setPendingId('');setStatus('Pendência descartada localmente')});
  })
 }
 return <details><summary>Projetos remotos · {session?(online?'conectado':'offline'):'sem sessão'}</summary>
 {!session?<><label>Organização (UUID)<input value={org} onChange={e=>setOrg(e.target.value)} disabled={busy}/></label><button disabled={!oidcAvailable()||busy} onClick={()=>{if(confirm('O login recarrega o editor. Salve ou exporte alterações locais antes de continuar.'))void beginLogin(org.trim()).catch(()=>setStatus('Não foi possível iniciar login'))}}>Entrar com Keycloak</button>{!oidcAvailable()&&<span>OIDC não configurado</span>}</>:<>
 <button disabled={busy} onClick={()=>signOut('Sessão local encerrada; pendências preservadas')}>Sair localmente</button><button disabled={busy} onClick={logoutFederated}>Sair do Keycloak</button><button disabled={busy||!online||!session.refreshToken} onClick={renew}>Renovar sessão</button>
 <button disabled={busy||!online} onClick={listProjects}>Consultar projetos</button><button disabled={busy||!online} onClick={createRemoteProject}>Criar projeto remoto</button>
 <select aria-label="Projeto remoto" disabled={busy} value={projectId} onChange={e=>selectRemoteProject(e.target.value)}><option value="">Selecionar projeto remoto</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
 <button disabled={busy||!online||!projectId} onClick={listDiagrams}>Consultar diagramas</button><button disabled={busy||!online||!projectId} onClick={publishDiagram}>Publicar novo diagrama</button>
 <select aria-label="Diagrama remoto" disabled={busy} value={diagramId} onChange={e=>{setDiagramId(e.target.value);setBinding(null)}}><option value="">Selecionar diagrama remoto</option>{diagrams.map(d=><option key={d.id} value={d.id}>{d.name} · v{d.revision}</option>)}</select>
 <button disabled={busy||!online||!diagramId} onClick={openRemote}>Abrir versão remota</button><button disabled={busy||!binding||binding.generation!==props.generation} onClick={()=>saveRemote()}>Salvar revisão remota</button><label><input type="checkbox" checked={autoSync} onChange={e=>setAutoSync(e.target.checked)}/>Sincronização automática</label>
 <select aria-label="Criação remota pendente" disabled={busy} value={creationId} onChange={e=>setCreationId(e.target.value)}><option value="">Criações pendentes ({creations.length})</option>{creations.map(c=><option key={c.id} value={c.id}>{c.kind==='project'?'Projeto':'Diagrama'}: {c.name}</option>)}</select><button disabled={busy||!online||!chosenCreation} onClick={retryCreation}>Reenviar criação com mesma chave</button><button disabled={busy||!chosenCreation?.diagram} onClick={exportCreation}>Exportar criação pendente</button><button disabled={busy||!chosenCreation} onClick={discardCreation}>Descartar criação local</button>
 <select aria-label="Edição remota pendente" disabled={busy} value={pendingId} onChange={e=>setPendingId(e.target.value)}><option value="">Pendências ({pending.length})</option>{pending.map(p=><option key={p.id} value={p.id}>{new Date(p.createdAt).toLocaleString('pt-BR')} · v{p.expectedRevision} · {p.diagramId.slice(0,8)}</option>)}</select>
 <button disabled={busy||!online||!chosen} onClick={()=>reconcile()}>Reconciliar pendência</button><button disabled={busy||!online||!chosen} onClick={mergePending}>Mesclar alterações independentes</button><button disabled={busy||!online||!chosen} onClick={reapplyPending}>Reaplicar após conflito</button><button disabled={busy||!chosen} onClick={()=>{if(chosen&&props.loadEditor(JSON.stringify(chosen.diagram)))setBinding(null)}}>Abrir edição pendente</button><button disabled={busy||!chosen} onClick={exportPending}>Exportar edição pendente</button><button disabled={busy||!chosen} onClick={discardPending}>Descartar pendência local</button></>}
 {session&&<AiPanel session={session} getGeneration={props.getGeneration} readEditor={props.readEditor} loadEditor={props.loadEditor}/>}
 <span role="status" aria-live="polite">{status}</span></details>
}
