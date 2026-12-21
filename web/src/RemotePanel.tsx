import React,{useEffect,useRef,useState} from 'react';
import {beginLogin,finishLogin,oidcAvailable,type AuthenticatedSession} from './oidc';
import {clearRemoteSession,remoteListProjects,fetchRemoteDiagramList,remoteGetDiagram,remoteCreateProject,remoteCreateDiagram,remoteSaveRevision,type RemoteProject,type RemoteDiagram} from './remote';
import {valid,type Diagram} from './model';

const PREFIX='axe-diagram:remote-pending:';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Pending={id:string;organizationId:string;subject:string;diagramId:string;projectId:string;expectedRevision:number;createdAt:string;diagram:Diagram};
type Binding={id:string;projectId:string;revision:number;generation:number};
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
 function refreshPending(s:AuthenticatedSession){if(sessionRef.current===s)setPending(pendingList(s))}
 function signOut(message:string){
  operation.current?.abort();sessionRef.current=null;setSession(null);clearRemoteSession();setProjects([]);setProjectId('');setDiagrams([]);setDiagramId('');setBinding(null);setPending([]);setPendingId('');setStatus(message);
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
 async function run(action:(s:AuthenticatedSession,signal:AbortSignal)=>Promise<void>){
  const s=sessionRef.current;if(!s||busyRef.current)return;
  if(s.expiresAt<=Date.now()){signOut('Sessão expirada');return}
  const ctrl=new AbortController();operation.current=ctrl;busyRef.current=true;setBusy(true);
  const timer=setTimeout(()=>ctrl.abort(),30000);
  try{await action(s,ctrl.signal)}
  catch(e){if(sessionRef.current===s)setStatus(ctrl.signal.aborted?'Operação interrompida; consulte o servidor antes de reenviar':e instanceof TypeError?'Conexão indisponível; pendências preservadas':e instanceof DOMException?'Operação local indisponível; confira o armazenamento':e instanceof Error?e.message:'Operação não concluída')}
  finally{clearTimeout(timer);operation.current=null;busyRef.current=false;setBusy(false);if(sessionRef.current===s)try{refreshPending(s)}catch{/* recovery record remains on disk */}}
 }
 function listProjects(){void run(async(s,signal)=>{const list=await remoteListProjects(s,signal);assertSession(s,signal);setProjects(list);setStatus('Projetos consultados')})}
 function selectRemoteProject(id:string){setProjectId(id);setDiagrams([]);setDiagramId('');setBinding(null);if(id)void run(async(s,signal)=>{const list=await fetchRemoteDiagramList(s,id,signal);assertSession(s,signal);setDiagrams(list);setStatus('Diagramas consultados')})}
 function listDiagrams(){if(projectId)void run(async(s,signal)=>{const list=await fetchRemoteDiagramList(s,projectId,signal);assertSession(s,signal);setDiagrams(list);setStatus('Diagramas consultados')})}
 function openRemote(){if(!diagramId)return;void run(async(s,signal)=>{
  const raw=props.readEditor(),generation=props.getGeneration();const remote=await remoteGetDiagram(s,diagramId,signal);assertSession(s,signal);
  if(remote.projectId.toLowerCase()!==projectId.toLowerCase()||props.getGeneration()!==generation||props.readEditor()!==raw)throw Error('Abertura cancelada: documento ou destino alterado');
  if(props.loadEditor(JSON.stringify(remote.content))){setBinding({id:remote.id,projectId:remote.projectId,revision:remote.revision,generation:props.getGeneration()});setStatus('Diagrama remoto aberto na revisão '+remote.revision)}
 })}
 function createRemoteProject(){const name=window.prompt('Nome do novo projeto remoto')?.trim();if(!name)return;void run(async(s,signal)=>{
  let id:string;try{id=await remoteCreateProject(s,name,signal)}catch{throw Error('Criação não confirmada; consulte projetos antes de tentar novamente')}assertSession(s,signal);const list=await remoteListProjects(s,signal);assertSession(s,signal);setProjects(list);setProjectId(id);setDiagrams([]);setDiagramId('');setBinding(null);setStatus('Projeto criado');
 })}
 function publishDiagram(){
  if(!projectId)return;const name=window.prompt('Nome do diagrama a publicar')?.trim();if(!name)return;
  void run(async(s,signal)=>{const raw=props.readEditor(),generation=props.getGeneration();const data=editorDiagram(raw);
   if(!confirm('Criar um novo diagrama remoto com o conteúdo atual?'))return;
   let remote:RemoteDiagram;try{remote=await remoteCreateDiagram(s,projectId,name,data,signal)}catch{throw Error('Publicação não confirmada; consulte diagramas antes de tentar novamente')}assertSession(s,signal);
   if(remote.projectId.toLowerCase()!==projectId.toLowerCase())throw Error('Resposta inconclusiva; consulte os diagramas');
   setDiagrams(old=>[...old.filter(d=>d.id!==remote.id),remote]);setDiagramId(remote.id);
   let unchanged=false;try{unchanged=props.getGeneration()===generation&&canonical(editorDiagram(props.readEditor()))===canonical(remote.content)}catch{/* edits may be in progress */}
   setBinding(unchanged?{id:remote.id,projectId:remote.projectId,revision:remote.revision,generation}:null);
   setStatus('Diagrama publicado; se houve alterações posteriores, reabra antes de sincronizar');
  })
 }
 async function acknowledge(s:AuthenticatedSession,signal:AbortSignal,p:Pending,remote:RemoteDiagram,expectedRaw:string){
  assertSession(s,signal);
  const key=PREFIX+p.id;
  if(remote.id.toLowerCase()!==p.diagramId.toLowerCase()||remote.projectId.toLowerCase()!==p.projectId.toLowerCase()||canonical(remote.content)!==canonical(p.diagram))throw Error('Resposta inconclusiva; pendência preservada');
  if(localStorage.getItem(key)!==expectedRaw)throw Error('Pendência alterada por outro contexto');
  localStorage.removeItem(key);
  setBinding(old=>old&&old.id===p.diagramId&&old.revision===p.expectedRevision?{...old,revision:remote.revision}:old);
  setDiagrams(old=>old.map(d=>d.id===remote.id?remote:d));
  setPendingId('');refreshPending(s);setStatus('Conteúdo reconciliado na revisão '+remote.revision);
 }
 function saveRemote(){
  if(!binding)return;
  void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Sincronização exige Web Locks');
   const bound=binding;if(bound.generation!==props.getGeneration())throw Error('Documento substituído; abra o destino remoto novamente');
   const data=editorDiagram(props.readEditor());if(!confirm('Salvar uma revisão no diagrama remoto aberto?'))return;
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
  });
 }
 function reconcile(){
  if(!chosen)return;
  void run(async(s,signal)=>{
   if(!navigator.locks)throw Error('Reconciliação exige Web Locks');
   await navigator.locks.request(lockName(s,chosen.diagramId),{mode:'exclusive',signal},async()=>{
    assertSession(s,signal);const key=PREFIX+chosen.id,raw=localStorage.getItem(key);if(raw===null)throw Error('Pendência não encontrada');
    const p=parsePending(raw,key);if(!sameOwner(p,s))throw Error('Pendência pertence a outra sessão');
    const remote=await remoteGetDiagram(s,p.diagramId,signal);assertSession(s,signal);
    if(remote.projectId.toLowerCase()!==p.projectId.toLowerCase())throw Error('Destino remoto não corresponde à pendência');
    if(canonical(remote.content)===canonical(p.diagram)){await acknowledge(s,signal,p,remote,raw);return}
    if(remote.revision!==p.expectedRevision){setStatus('Conflito: servidor na revisão '+remote.revision+', edição local baseada na '+p.expectedRevision+'. Exporte ou abra a pendência para recuperar a edição; nenhuma sobrescrita automática.');return}
    if(!confirm('O servidor ainda está na revisão esperada. Reenviar a edição pendente?'))return;
    const saved=await remoteSaveRevision(s,p.diagramId,p.expectedRevision,p.diagram,signal);await acknowledge(s,signal,p,saved,raw);
   });
  });
 }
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
 <button disabled={busy} onClick={()=>signOut('Sessão local encerrada; pendências preservadas')}>Sair localmente</button>
 <button disabled={busy||!online} onClick={listProjects}>Consultar projetos</button><button disabled={busy||!online} onClick={createRemoteProject}>Criar projeto remoto</button>
 <select aria-label="Projeto remoto" disabled={busy} value={projectId} onChange={e=>selectRemoteProject(e.target.value)}><option value="">Selecionar projeto remoto</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
 <button disabled={busy||!online||!projectId} onClick={listDiagrams}>Consultar diagramas</button><button disabled={busy||!online||!projectId} onClick={publishDiagram}>Publicar novo diagrama</button>
 <select aria-label="Diagrama remoto" disabled={busy} value={diagramId} onChange={e=>{setDiagramId(e.target.value);setBinding(null)}}><option value="">Selecionar diagrama remoto</option>{diagrams.map(d=><option key={d.id} value={d.id}>{d.name} · v{d.revision}</option>)}</select>
 <button disabled={busy||!online||!diagramId} onClick={openRemote}>Abrir versão remota</button><button disabled={busy||!binding||binding.generation!==props.generation} onClick={saveRemote}>Salvar revisão remota</button>
 <select aria-label="Edição remota pendente" disabled={busy} value={pendingId} onChange={e=>setPendingId(e.target.value)}><option value="">Pendências ({pending.length})</option>{pending.map(p=><option key={p.id} value={p.id}>{new Date(p.createdAt).toLocaleString('pt-BR')} · v{p.expectedRevision} · {p.diagramId.slice(0,8)}</option>)}</select>
 <button disabled={busy||!online||!chosen} onClick={reconcile}>Reconciliar pendência</button><button disabled={busy||!online||!chosen} onClick={reapplyPending}>Reaplicar após conflito</button><button disabled={busy||!chosen} onClick={()=>{if(chosen&&props.loadEditor(JSON.stringify(chosen.diagram)))setBinding(null)}}>Abrir edição pendente</button><button disabled={busy||!chosen} onClick={exportPending}>Exportar edição pendente</button><button disabled={busy||!chosen} onClick={discardPending}>Descartar pendência local</button></>}
 <span role="status" aria-live="polite">{status}</span></details>
}
