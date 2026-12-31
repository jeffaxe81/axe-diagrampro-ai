import {QueryClientProvider} from '@tanstack/react-query';
import {remoteQueryClient} from './remote';
import {RemotePanel} from './RemotePanel';
import {geometry,shapes,connectors,shapeMarkup,exportSvg,anchor,edgePath} from './geometry';
import {Handle,Position,NodeResizer,useUpdateNodeInternals,useInternalNode,BaseEdge,type EdgeProps,type NodeProps} from '@xyflow/react';
import {History} from './history';
import React,{useState,useRef} from 'react';import{createRoot}from'react-dom/client';import{ReactFlow,Background,Controls,MiniMap,applyNodeChanges,applyEdgeChanges,addEdge,type NodeChange,type EdgeChange,type Connection}from'@xyflow/react';import{create}from'zustand';import{valid,type Diagram}from'./model';import '@xyflow/react/dist/style.css';import './style.css';
const useDiagram=create<Diagram>(()=>({nodes:[],edges:[]}));const set=useDiagram.setState;
const ResizeHistoryContext=React.createContext<{record:(d:Diagram)=>boolean;epoch:React.MutableRefObject<number>;invalidate:()=>void;report:(message:string)=>void}|null>(null);
function ShapeNode({id,data,selected}:NodeProps){const resizeHistory=React.useContext(ResizeHistoryContext);const resizeStart=useRef<{diagram:Diagram;epoch:number}|null>(null);const g=geometry(data);const update=useUpdateNodeInternals();React.useLayoutEffect(()=>{update(id)},[id,g.width,g.height,g.rotation,update]);const handle=(source:boolean)=>{const a=anchor({x:0,y:0},data,source);return {left:a.x,top:a.y,right:"auto",bottom:"auto",transform:"translate(-50%,-50%)"}};return <div style={{width:'100%',height:'100%',minWidth:40,minHeight:40}}><NodeResizer isVisible={selected} minWidth={40} minHeight={40} maxWidth={1000} maxHeight={1000} onResizeStart={()=>{resizeStart.current=null;if(!resizeHistory)return;try{resizeStart.current={diagram:structuredClone({nodes:useDiagram.getState().nodes.filter(n=>n.id===id),edges:[]}),epoch:resizeHistory.epoch.current}}catch{resizeHistory.invalidate();resizeHistory.report('Histórico limpo: não foi possível registrar o estado anterior ao redimensionamento')}}} onResizeEnd={(_,p)=>{const start=resizeStart.current;resizeStart.current=null;if(!start||!resizeHistory||start.epoch!==resizeHistory.epoch.current)return;const before=start.diagram;const latest=useDiagram.getState();const original=before?.nodes.find(n=>n.id===id);if(!original||!latest.nodes.some(n=>n.id===id))return;const next=persistentDiagram({nodes:latest.nodes.map(n=>n.id===id?{...n,position:{x:p.x,y:p.y},style:{...n.style,width:p.width,height:p.height},data:{...n.data,width:p.width,height:p.height}}:n),edges:latest.edges});const previous=persistentDiagram({nodes:latest.nodes.map(n=>{if(n.id!==id)return n;const {width,height,style,...rest}=n;const {width:styleWidth,height:styleHeight,...styleRest}=style??{};const {width:dataWidth,height:dataHeight,...dataRest}=n.data;return {...rest,position:original.position,...(Object.hasOwn(original,'width')?{width:original.width}:{}),...(Object.hasOwn(original,'height')?{height:original.height}:{}),...(Object.hasOwn(original,'style')||Object.keys(styleRest).length>0?{style:{...styleRest,...(Object.hasOwn(original.style??{},'width')?{width:original.style!.width}:{}),...(Object.hasOwn(original.style??{},'height')?{height:original.style!.height}:{})}}:{}),data:{...dataRest,...(Object.hasOwn(original.data,'width')?{width:original.data.width}:{}),...(Object.hasOwn(original.data,'height')?{height:original.data.height}:{})}}}),edges:latest.edges});if(!valid(previous)){resizeHistory.invalidate();resizeHistory.report('Não foi possível recuperar o estado anterior ao redimensionamento');return}if(!valid(next)){set(previous);resizeHistory.report('Redimensionamento inválido: estado anterior restaurado');return}const g=geometry(original.data);if(g.width!==p.width||g.height!==p.height||original.position.x!==p.x||original.position.y!==p.y){if(!resizeHistory.record(previous)){set(previous);resizeHistory.report('Redimensionamento cancelado: não foi possível registrar o histórico');return}}set(next)}}/><Handle type="target" position={Position.Top} style={handle(false)}/><svg width="100%" height="100%" viewBox={`0 0 ${g.width} ${g.height}`} style={{transform:`rotate(${g.rotation}deg)`}}><g dangerouslySetInnerHTML={{__html:shapeMarkup(data)}}/><text x={g.width/2} y={g.height/2} textAnchor="middle" dominantBaseline="middle" fill="#172554" fontFamily="Arial" fontSize={13}>{String(data.label)}</text></svg><Handle type="source" position={Position.Bottom} style={handle(true)}/></div>}
const nodeTypes={shape:ShapeNode};
function DiagramEdge(p:EdgeProps){const a=useInternalNode(p.source),b=useInternalNode(p.target);const A=a?.type==='shape'?anchor(a.internals.positionAbsolute,a.data,true):{x:p.sourceX,y:p.sourceY};const B=b?.type==='shape'?anchor(b.internals.positionAbsolute,b.data,false):{x:p.targetX,y:p.targetY};return <BaseEdge id={p.id} path={edgePath(A,B,p.type)} style={{stroke:'#64748b',strokeWidth:2,...p.style}} markerEnd={p.markerEnd}/>}
const edgeTypes=Object.fromEntries(connectors.map(t=>[t,DiagramEdge]));

// React Flow interaction and measurement state is not part of a saved diagram.
function persistentDiagram(d:Diagram):Diagram {
 return {nodes:d.nodes.map(({selected,dragging,resizing,measured,...node})=>node),edges:d.edges.map(({selected,...edge})=>edge)};
}
// Independent snapshots use one storage entry per UUID; the legacy key stays untouched.
const COPY_PREFIX='axe-diagram:copy:';
type SavedCopy={key:string;label:string};
function savedCopies():SavedCopy[]{
 const copies:SavedCopy[]=[];
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);if(!key||!key.startsWith(COPY_PREFIX))continue;
  const match=/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):([\s\S]*)$/i.exec(key.slice(COPY_PREFIX.length));
  if(!match)continue;
  try{const label=decodeURIComponent(match[2]);if(label)copies.push({key,label:label+' ('+match[1].slice(0,8)+')'})}catch{/* Ignore malformed keys without modifying storage. */}
 }
 return copies.sort((a,b)=>a.label.localeCompare(b.label)||a.key.localeCompare(b.key));
}
// Versioned local projects: one atomic storage entry per project, retaining all revisions.
const PROJECT_PREFIX='axe-diagram:project:';
const PROJECT_LIMIT=50;
type ProjectRevision={revision:number;createdAt:string;diagram:Diagram};
type ProjectState='active'|'archived'|'trash';
type LocalProject={schemaVersion:1;id:string;name:string;state?:ProjectState;versions:ProjectRevision[]};
const DRAFT_PREFIX='axe-diagram:draft:';
type DraftSummary={key:string;updatedAt:string};
type ProjectSummary={id:string;name:string;state:ProjectState;versions:{revision:number;createdAt:string}[]};
function projectName(name:string):boolean{return name.length>0&&name.length<=80&&name===name.trim()&&!/[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(name)}
function projectId(id:string):boolean{return /^(?:legacy|(?:copy-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(id)}
function parseProject(raw:string,id:string):LocalProject {
 if(!projectId(id)||new Blob([raw]).size>=5000000)throw Error('Projeto inválido ou muito grande');
 const p:unknown=JSON.parse(raw);
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Projeto inválido');
 const v=p as Partial<LocalProject>;
 if((v.state!==undefined&&!['active','archived','trash'].includes(v.state))||v.schemaVersion!==1||v.id!==id||typeof v.name!=='string'||!projectName(v.name)||!Array.isArray(v.versions)||v.versions.length<1||v.versions.length>PROJECT_LIMIT)throw Error('Formato de projeto inválido');
 for(let i=0;i<v.versions.length;i++){
  const revision=v.versions[i];
  if(!revision||revision.revision!==i+1||typeof revision.createdAt!=='string'||!Number.isFinite(Date.parse(revision.createdAt))||!valid(revision.diagram))throw Error('Versão inválida');
 }
 return v as LocalProject;
}
function projectSummaries():{projects:ProjectSummary[];invalid:number}{
 const projects:ProjectSummary[]=[];let invalid=0;
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);if(!key?.startsWith(PROJECT_PREFIX))continue;
  const raw=localStorage.getItem(key);if(raw===null)continue;
  try{const p=parseProject(raw,key.slice(PROJECT_PREFIX.length));projects.push({id:p.id,name:p.name,state:p.state??'active',versions:p.versions.map(({revision,createdAt})=>({revision,createdAt}))})}
  catch{invalid++}
 }
 return {projects:projects.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)),invalid};
}
function writeProject(p:LocalProject){
 const raw=JSON.stringify(p);parseProject(raw,p.id);localStorage.setItem(PROJECT_PREFIX+p.id,raw);
}
function parseSavedDiagram(raw:string):Diagram {
 if(new Blob([raw]).size>=5000000)throw Error('Diagrama muito grande');
 const value:unknown=JSON.parse(raw);if(!valid(value))throw Error('Diagrama inválido');
 return persistentDiagram(value);
}
function App(){const d=useDiagram();const [selected,select]=useState<string|null>(null),[status,msg]=useState('Pronto');const [historyInstance]=useState(()=>new History<Diagram>());const history=useRef(historyInstance);const textSession=useRef<{id:string;recorded:boolean}|null>(null);const dragStart=useRef<Diagram|null>(null);const importSequence=useRef(0);const resizeEpoch=useRef(0);const [copies,setCopies]=useState<SavedCopy[]>([]);const [copyKey,setCopyKey]=useState('');
const editorGeneration=useRef(0);const [editorGenerationView,setEditorGenerationView]=useState(0);
function advanceEditorGeneration(){editorGeneration.current++;setEditorGenerationView(editorGeneration.current)}
const [projectList,setProjectList]=useState<ProjectSummary[]>([]);
const [projectIdSelected,setProjectIdSelected]=useState('');
const [revisionSelected,setRevisionSelected]=useState('');
const [invalidProjects,setInvalidProjects]=useState(0);
const project=projectList.find(p=>p.id===projectIdSelected);
const [autoEnabled,setAutoEnabled]=useState(false);
const autoTarget=useRef<{id:string;expected:string}|null>(null);
const [draftEnabled,setDraftEnabled]=useState(false);
const draftActive=useRef(false);
 const draftGeneration=useRef(0);
const [drafts,setDrafts]=useState<DraftSummary[]>([]);
const [draftKeySelected,setDraftKeySelected]=useState('');
const draftSlot=useRef<{key:string;expected:string|null}|null>(null);
const draftBaseline=useRef('');
function stopAuto(){autoTarget.current=null;setAutoEnabled(false)}
function startFreshDraft(){draftGeneration.current++;draftSlot.current=null;draftBaseline.current=JSON.stringify(persistentDiagram(current()))}
function refreshDrafts(){
 try{
  const list:DraftSummary[]=[];
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);if(!key?.startsWith(DRAFT_PREFIX))continue;
   const raw=localStorage.getItem(key);if(raw===null)continue;
   try{const draft=parseDraft(raw);list.push({key,updatedAt:draft.updatedAt})}catch{/* preserve malformed entries */}
  }
  setDrafts(list.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)));
 }catch{msg('Não foi possível listar rascunhos')}
}
function parseDraft(raw:string):{updatedAt:string;diagram:Diagram}{
 if(new Blob([raw]).size>=5000000)throw Error('Rascunho muito grande');
 const obj=JSON.parse(raw);
 if(!obj||obj.schemaVersion!==1||typeof obj.updatedAt!=='string'||!Number.isFinite(Date.parse(obj.updatedAt))||!valid(obj.diagram))throw Error('Rascunho inválido');
 return obj;
}
React.useEffect(()=>{refreshDrafts();window.addEventListener('storage',refreshDrafts);return()=>window.removeEventListener('storage',refreshDrafts)},[]);
function enableDrafts(enabled:boolean){
 if(enabled&&!navigator.locks){msg('Rascunhos automáticos exigem Web Locks');return}
 draftGeneration.current++;
 if(enabled){draftBaseline.current='';draftSlot.current=null}
 else draftSlot.current=null;
 draftActive.current=enabled;setDraftEnabled(enabled)
}
function openDraft(){
 try{
  if(!draftKeySelected.startsWith(DRAFT_PREFIX)||!drafts.some(draft=>draft.key===draftKeySelected))throw Error('Selecione um rascunho válido');
  const raw=localStorage.getItem(draftKeySelected);if(raw===null)throw Error('Rascunho não encontrado');
  load(JSON.stringify(parseDraft(raw).diagram));
 }catch(e){reportProjectError(e)}
}
async function removeDraft(){
 const key=draftKeySelected;if(!key.startsWith(DRAFT_PREFIX)||!drafts.some(draft=>draft.key===key)||!navigator.locks)return;
 try{
  const expected=localStorage.getItem(key);if(expected===null)return;
  if(draftSlot.current?.key===key)throw Error('Desative o rascunho automático antes de excluir o rascunho atual');
  if(!confirm('Excluir este rascunho local? As versões dos projetos não serão alteradas.'))return;
  await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
   if(localStorage.getItem(key)!==expected){msg('Rascunho alterado durante a espera');return}
   if(draftSlot.current?.key===key){msg('Desative o rascunho automático antes de excluir o rascunho atual');return}
   localStorage.removeItem(key);setDraftKeySelected('');refreshDrafts();msg('Rascunho excluído');
  });
 }catch(e){reportProjectError(e)}
}
function startAuto(){
 try{
  if(!project||project.state!=='active'||!navigator.locks)throw Error('Selecione um projeto ativo e use um navegador com Web Locks');
  const expected=localStorage.getItem(PROJECT_PREFIX+project.id);if(expected===null)throw Error('Projeto não encontrado');
  const p=parseProject(expected,project.id);
  if((p.state??'active')!=='active'||snapshotProject()!==JSON.stringify(persistentDiagram(p.versions[p.versions.length-1].diagram)))throw Error('Abra a última versão do projeto antes de ativar o versionamento automático');
  autoTarget.current={id:p.id,expected};setAutoEnabled(true);msg('Versionamento automático ativado após 30 segundos sem edições');
 }catch(e){reportProjectError(e)}
}
React.useEffect(()=>{
 if(!draftEnabled&&!autoEnabled)return;
 let cancelled=false;let raw:string;
 try{raw=snapshotProject()}catch{return}
 const generation=draftGeneration.current;
  const draftTimer=draftEnabled?setTimeout(()=>{
  void (async()=>{try{
   if(cancelled||draftGeneration.current!==generation||!draftActive.current||!navigator.locks||raw===draftBaseline.current)return;
   await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
    if(cancelled||draftGeneration.current!==generation||!draftActive.current||snapshotProject()!==raw)return;
    const slot=draftSlot.current??{key:DRAFT_PREFIX+crypto.randomUUID(),expected:null};
    if(localStorage.getItem(slot.key)!==slot.expected)throw Error('Rascunho modificado por outro contexto; reative o salvamento');
    const value=JSON.stringify({schemaVersion:1,updatedAt:new Date().toISOString(),diagram:parseSavedDiagram(raw)});
    parseDraft(value);localStorage.setItem(slot.key,value);
    draftSlot.current={key:slot.key,expected:value};draftBaseline.current=raw;refreshDrafts();
   });
  }catch(e){if(!cancelled&&draftGeneration.current===generation){draftGeneration.current++;draftActive.current=false;setDraftEnabled(false);draftSlot.current=null;reportProjectError(e)}}})();
 },1500):undefined;
 const target=autoTarget.current;
 const autoTimer=autoEnabled&&target?setTimeout(()=>{
  void (async()=>{try{
   if(cancelled||autoTarget.current!==target||!navigator.locks)return;
   await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
    if(cancelled||autoTarget.current!==target||snapshotProject()!==raw)return;
    const key=PROJECT_PREFIX+target.id;
    if(localStorage.getItem(key)!==target.expected)throw Error('Projeto alterado em outro contexto; versionamento automático interrompido');
    const p=parseProject(target.expected,target.id);
    if((p.state??'active')!=='active')throw Error('Projeto não está ativo');
    if(JSON.stringify(persistentDiagram(p.versions[p.versions.length-1].diagram))===raw)return;
    if(p.versions.length>=PROJECT_LIMIT)throw Error('Limite de versões atingido; versionamento automático interrompido');
    const revision=p.versions.length+1;
    const next={...p,versions:[...p.versions,{revision,createdAt:new Date().toISOString(),diagram:parseSavedDiagram(raw)}]};
    writeProject(next);target.expected=JSON.stringify(next);refreshProjects();msg('Versão automática '+revision+' salva em '+p.name);
   });
  }catch(e){if(!cancelled&&autoTarget.current===target){stopAuto();reportProjectError(e)}}})();
 },30000):undefined;
 return()=>{cancelled=true;clearTimeout(draftTimer);clearTimeout(autoTimer)};
},[d,draftEnabled,autoEnabled]);
async function changeProjectState(state:ProjectState){
 if(!project)return;
 try{
  if(!navigator.locks)throw Error('Projetos locais indisponíveis sem Web Locks');
  const key=PROJECT_PREFIX+project.id;const expected=localStorage.getItem(key);if(expected===null)throw Error('Projeto não encontrado');
  const p=parseProject(expected,project.id);if((p.state??'active')===state)return;
  if(!confirm((state==='trash'?'Mover para a lixeira':state==='archived'?'Arquivar':'Restaurar')+' o projeto '+p.name+'? Todas as revisões serão mantidas.'))return;
  await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
   if(localStorage.getItem(key)!==expected){msg('Projeto alterado durante a espera');return}
   writeProject({...p,state});if(autoTarget.current?.id===p.id)stopAuto();refreshProjects();msg(state==='trash'?'Projeto movido para lixeira recuperável':state==='archived'?'Projeto arquivado':'Projeto restaurado');
  });
 }catch(e){reportProjectError(e)}
}
function refreshProjects(){
 try{const result=projectSummaries();setProjectList(result.projects);setInvalidProjects(result.invalid)}
 catch{msg('Não foi possível listar projetos locais')}
}
React.useEffect(()=>{refreshProjects();window.addEventListener('storage',refreshProjects);return()=>window.removeEventListener('storage',refreshProjects)},[]);
function selectProject(id:string){stopAuto();setProjectIdSelected(id);setRevisionSelected('')}
function snapshotProject():string {
 if(gestureActive())throw Error('Conclua a edição gráfica antes de salvar');
 const diagram=current();if(!valid(diagram))throw Error('Diagrama inválido');
 const raw=JSON.stringify(persistentDiagram(diagram));parseSavedDiagram(raw);return raw;
}
function reportProjectError(e:unknown){msg(e instanceof DOMException&&e.name==='QuotaExceededError'?'Espaço local insuficiente; versões anteriores preservadas':e instanceof Error?e.message:'Operação de projeto não concluída')}
async function createProject(source?:{key:string;id:string;name:string}){
 try{
  if(!navigator.locks){msg('Projetos locais indisponíveis sem Web Locks');return}
  const raw=source?localStorage.getItem(source.key):snapshotProject();
  if(raw===null){msg('Documento de origem não encontrado');return}
  const diagram=parseSavedDiagram(raw);
  const name=window.prompt('Nome do projeto (até 80 caracteres)',source?.name??'')?.trim();if(!name)return;
  if(!projectName(name))throw Error('Nome de projeto inválido');
  const id=source?.id??crypto.randomUUID();
  await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
   if(source?localStorage.getItem(source.key)!==raw:snapshotProject()!==raw){msg('Criação cancelada: origem alterada durante a espera');return}
   const existing=localStorage.getItem(PROJECT_PREFIX+id);
   if(existing!==null){
    if(!source)throw Error('Identificador já existente; tente novamente');
    parseProject(existing,id);refreshProjects();selectProject(id);msg('Origem já migrada; dados existentes preservados');return
   }
   writeProject({schemaVersion:1,id,name,versions:[{revision:1,createdAt:new Date().toISOString(),diagram}]});
   refreshProjects();selectProject(id);msg(source?'Migração concluída; origem preservada':'Projeto criado na versão 1');
  });
 }catch(e){reportProjectError(e)}
}
function migrateLegacy(){void createProject({key:'axe-diagram',id:'legacy',name:'Projeto principal'})}
function migrateCopy(){
 const copy=copies.find(c=>c.key===copyKey);if(!copy)return;
 const id=copy.key.slice(COPY_PREFIX.length, COPY_PREFIX.length+36).toLowerCase();
 void createProject({key:copy.key,id:'copy-'+id,name:copy.label.slice(0,80)});
}
async function appendRevision(){
 if(!project)return;
 const id=project.id;
 try{
  if(!navigator.locks)throw Error('Projetos locais indisponíveis sem Web Locks');
  const raw=snapshotProject();const key=PROJECT_PREFIX+id;
  const expected=localStorage.getItem(key);if(expected===null)throw Error('Projeto não encontrado');
  const p=parseProject(expected,id);if((p.state??'active')!=='active')throw Error('Restaure o projeto antes de salvar versões');
  if(!confirm('Salvar o conteúdo atual como nova versão de '+p.name+'? As versões anteriores serão preservadas.'))return;
  await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
   if(localStorage.getItem(key)!==expected||snapshotProject()!==raw){msg('Salvamento cancelado: projeto ou conteúdo alterado durante a espera');return}
   if(JSON.stringify(persistentDiagram(p.versions[p.versions.length-1].diagram))===raw){msg('Conteúdo idêntico à última versão');return}
   if(p.versions.length>=PROJECT_LIMIT)throw Error('Limite de 50 versões atingido; crie outro projeto');
   const revision=p.versions.length+1;
   writeProject({...p,versions:[...p.versions,{revision,createdAt:new Date().toISOString(),diagram:parseSavedDiagram(raw)}]});
   if(autoTarget.current?.id===id)stopAuto();refreshProjects();msg('Versão '+revision+' salva em '+p.name);
  });
 }catch(e){reportProjectError(e)}
}
function openRevision(){
 if(!project)return;
 try{
  const raw=localStorage.getItem(PROJECT_PREFIX+project.id);if(raw===null)throw Error('Projeto não encontrado');
  const p=parseProject(raw,project.id);
  const revision=revisionSelected===''?p.versions[p.versions.length-1]:p.versions.find(v=>String(v.revision)===revisionSelected);
  if(!revision)throw Error('Versão não encontrada');
  load(JSON.stringify(revision.diagram));
 }catch(e){reportProjectError(e)}
}
function exportProjectBackup(){
 if(!project)return;
 try{
  const raw=localStorage.getItem(PROJECT_PREFIX+project.id);if(raw===null)throw Error('Projeto não encontrado');
  const p=parseProject(raw,project.id);
  download(JSON.stringify(p),'application/json','axe-projeto-'+p.id+'.json');
 }catch(e){reportProjectError(e)}
}
async function importProjectBackup(file:File){
 try{
  if(!navigator.locks)throw Error('Projetos locais indisponíveis sem Web Locks');
  if(file.size>=5000000)throw Error('Backup muito grande');
  const raw=await file.text();if(new Blob([raw]).size>=5000000)throw Error('Backup muito grande');
  const envelope:unknown=JSON.parse(raw);
  if(!envelope||typeof envelope!=='object'||!('id' in envelope)||typeof envelope.id!=='string')throw Error('Backup inválido');
  const backup=parseProject(raw,envelope.id);
  const name=window.prompt('Nome do projeto recuperado',backup.name)?.trim();
  if(!name)return;if(!projectName(name))throw Error('Nome de projeto inválido');
  const id=crypto.randomUUID();
  await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
   if(localStorage.getItem(PROJECT_PREFIX+id)!==null)throw Error('Identificador já existente; tente novamente');
   writeProject({...backup,id,name,state:'active'});
   refreshProjects();selectProject(id);msg('Backup recuperado em novo projeto, com '+backup.versions.length+' versão(ões)');
  });
 }catch(e){reportProjectError(e)}
}
async function renameProject(){
 if(!project)return;
 const id=project.id;
 try{
  if(!navigator.locks)throw Error('Projetos locais indisponíveis sem Web Locks');
  const key=PROJECT_PREFIX+id;const expected=localStorage.getItem(key);if(expected===null)throw Error('Projeto não encontrado');
  const p=parseProject(expected,id);if((p.state??'active')!=='active')throw Error('Restaure o projeto antes de renomear');const name=window.prompt('Novo nome do projeto',p.name)?.trim();
  if(!name||name===p.name)return;if(!projectName(name))throw Error('Nome de projeto inválido');
  await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
   if(localStorage.getItem(key)!==expected){msg('Renomeação cancelada: projeto alterado em outro contexto');return}
   writeProject({...p,name});if(autoTarget.current?.id===id)stopAuto();refreshProjects();msg('Projeto renomeado');
  });
 }catch(e){reportProjectError(e)}
}

React.useEffect(()=>{
 const refresh=()=>{try{setCopies(savedCopies())}catch{setCopies([])}};
 refresh();window.addEventListener('storage',refresh);return()=>window.removeEventListener('storage',refresh);
},[]);
async function saveCopy(){
 try{
  if(gestureActive()){msg('Conclua a edição gráfica antes de salvar uma cópia');return}
  const snapshot=current();if(!valid(snapshot))throw Error();
  const raw=JSON.stringify(persistentDiagram(snapshot));if(new Blob([raw]).size>=5000000)throw Error();
  const name=window.prompt('Nome da cópia local (até 80 caracteres)')?.trim();
  if(!name)return;if(name.length>80){msg('Nome da cópia muito longo');return}
  if(!navigator.locks){msg('Salvamento indisponível: navegador sem proteção contra concorrência. Exporte o JSON.');return}
  const key=COPY_PREFIX+crypto.randomUUID()+':'+encodeURIComponent(name);
  await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{
   if(gestureActive()||JSON.stringify(persistentDiagram(current()))!==raw){msg('Cópia cancelada: projeto alterado durante a espera');return}
   if(localStorage.getItem(key)!==null){msg('Identificador da cópia já existe; tente novamente');return}
   localStorage.setItem(key,raw);
   msg('Cópia local salva: '+name);
   try{setCopies(savedCopies());setCopyKey(key)}catch{/* The storage write already succeeded even if listing fails. */}
  });
 }catch{msg('Falha ao salvar cópia local')}
}
function openCopy(){
 if(!copyKey)return;
 try{const raw=localStorage.getItem(copyKey);if(raw===null){msg('Cópia não encontrada');return}load(raw)}
 catch{msg('Falha ao abrir cópia local')}
}
function invalidateHistory(){textSession.current=null;dragStart.current=null;resizeEpoch.current++;history.current.clear()}function recordHistory(v:Diagram):boolean{try{history.current.record(v);if(history.current.canUndo)return true}catch{/* invalidate incomplete history */}invalidateHistory();msg('Histórico limpo: não foi possível registrar a alteração');return false}const resizeHistory=React.useMemo(()=>({record:(v:Diagram)=>{textSession.current=null;return recordHistory(persistentDiagram(v))},epoch:resizeEpoch,invalidate:invalidateHistory,report:msg}),[]);function gestureActive():boolean{return dragStart.current!==null||useDiagram.getState().nodes.some(node=>node.dragging||node.resizing)}function current():Diagram{const {nodes,edges}=useDiagram.getState();return {nodes,edges}}function change(next:Diagram):boolean{if(gestureActive()){msg('Conclua a movimentação ou o redimensionamento antes de editar');return false}textSession.current=null;if(!valid(next)){msg('Alteração inválida');return false}const previous=current();if(JSON.stringify(previous)===JSON.stringify(next))return true;if(JSON.stringify(persistentDiagram(previous))!==JSON.stringify(persistentDiagram(next))&&!recordHistory(persistentDiagram(previous)))return false;set(next);return true}function editNode(id:string,edit:(node:Diagram['nodes'][number])=>Diagram['nodes'][number]){const latest=current();const original=latest.nodes.find(x=>x.id===id);if(!original)return;const updated=edit(original);if(JSON.stringify(original)===JSON.stringify(updated))return;change({...latest,nodes:latest.nodes.map(x=>x.id===id?updated:x)})}function undo(){if(gestureActive()){msg('Conclua a movimentação ou o redimensionamento antes de desfazer');return}textSession.current=null;importSequence.current++;const hadUndo=history.current.canUndo;const v=history.current.undo(persistentDiagram(current()));if(v){dragStart.current=null;resizeEpoch.current++;set(v);select(null);msg('Alteração desfeita')}else msg(hadUndo?'Não foi possível desfazer: falha ao registrar o estado atual':'Nenhuma alteração para desfazer')}function redo(){if(gestureActive()){msg('Conclua a movimentação ou o redimensionamento antes de refazer');return}textSession.current=null;importSequence.current++;const hadRedo=history.current.canRedo;const v=history.current.redo(persistentDiagram(current()));if(v){dragStart.current=null;resizeEpoch.current++;set(v);select(null);msg('Alteração refeita')}else msg(hadRedo?'Não foi possível refazer: falha ao registrar o estado atual':'Nenhuma alteração para refazer')}const [connector,setConnector]=useState('smoothstep');const n=d.nodes.find(n=>n.id===selected);function add(label:string){const d=current();if(d.nodes.length>=1000){msg('Limite de 1.000 objetos atingido');return}try{change({nodes:[...d.nodes,{id:crypto.randomUUID(),position:{x:80+d.nodes.length%5*180,y:80+Math.floor(d.nodes.length/5)*100},type:"shape",style:{width:150,height:70},data:{label,width:150,height:70,shape:label==='Decisão'?'diamond':label==='Início'||label==='Fim'?'rounded':'rectangle'}}],edges:d.edges})}catch{msg('Falha ao criar objeto')}}function download(content:string,mime:string,filename:string){let url:string|undefined;try{url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();msg('Exportação solicitada')}catch{msg('Falha ao exportar')}finally{if(url){const pending=url;setTimeout(()=>URL.revokeObjectURL(pending),1000)}}}function load(raw:string):boolean{if(gestureActive()){msg('Conclua a movimentação ou o redimensionamento antes de abrir');return false}importSequence.current++;try{if(new Blob([raw]).size>=5000000)throw Error();const v:unknown=JSON.parse(raw);if(!valid(v))throw Error();const existing=current();if(JSON.stringify(persistentDiagram(existing))===JSON.stringify(persistentDiagram(v))){stopAuto();startFreshDraft();advanceEditorGeneration();msg('Projeto já aberto');return true}if((existing.nodes.length>0||existing.edges.length>0)&&!confirm('Substituir o projeto atual? Exporte ou salve antes se necessário.')){msg('Abertura cancelada');return false}if(!change(persistentDiagram(v)))return false;stopAuto();startFreshDraft();dragStart.current=null;resizeEpoch.current++;select(null);advanceEditorGeneration();msg('Projeto aberto');return true}catch{msg('Arquivo inválido');return false}}return <ResizeHistoryContext.Provider value={resizeHistory}><main><header><strong>AXE DiagramPro AI</strong><RemotePanel generation={editorGenerationView} getGeneration={()=>editorGeneration.current} readEditor={snapshotProject} loadEditor={load}/><button onClick={()=>{if(gestureActive()){msg('Conclua a movimentação ou o redimensionamento antes de limpar');return}if(confirm('Limpar o projeto atual?')){importSequence.current++;if(!change({nodes:[],edges:[]}))return;stopAuto();startFreshDraft();dragStart.current=null;resizeEpoch.current++;select(null);advanceEditorGeneration();msg('Novo projeto')}}}>Novo</button><button onClick={async()=>{try{const snapshot=current();if(dragStart.current||snapshot.nodes.some(node=>node.dragging||node.resizing)){msg('Conclua a movimentação ou o redimensionamento antes de salvar');return}if(!valid(snapshot))throw Error();const raw=JSON.stringify(persistentDiagram(snapshot));if(new Blob([raw]).size>=5000000)throw Error();const previous=localStorage.getItem('axe-diagram');if(previous!==raw&&previous!==null&&!confirm('Substituir o projeto salvo localmente? Exporte o anterior antes se necessário.')){msg('Salvamento cancelado');return}if(!navigator.locks){msg('Salvamento indisponível: navegador sem proteção contra concorrência. Exporte o JSON.');return}await navigator.locks.request('axe-diagram-save',{mode:'exclusive'},()=>{if(localStorage.getItem('axe-diagram')!==previous){msg('Salvamento cancelado: outro contexto alterou o projeto salvo');return}if(dragStart.current||current().nodes.some(node=>node.dragging||node.resizing)||JSON.stringify(persistentDiagram(current()))!==raw){msg('Salvamento cancelado: o projeto foi alterado durante a espera');return}if(previous===raw){msg('Projeto já salvo localmente');return}localStorage.setItem('axe-diagram',raw);msg('Salvo localmente')})}catch{msg('Falha ao salvar')}}}>Salvar principal</button><button onClick={()=>{try{const raw=localStorage.getItem('axe-diagram');if(raw===null){msg('Nenhum projeto salvo');return}load(raw)}catch{msg('Falha ao reabrir projeto')}}}>Reabrir principal</button><button onClick={saveCopy}>Salvar cópia</button><select aria-label="Cópias locais independentes" value={copies.some(copy=>copy.key===copyKey)?copyKey:''} onChange={e=>setCopyKey(e.target.value)}><option value="">Selecionar cópia local</option>{copies.map(copy=><option key={copy.key} value={copy.key}>{copy.label}</option>)}</select><button disabled={!copies.some(copy=>copy.key===copyKey)} onClick={openCopy}>Abrir cópia</button><button onClick={()=>void createProject()}>Criar projeto versionado</button><button onClick={migrateLegacy}>Migrar principal</button><button disabled={!copies.some(copy=>copy.key===copyKey)} onClick={migrateCopy}>Migrar cópia selecionada</button><select aria-label="Projetos versionados" value={project?.id??''} onChange={e=>selectProject(e.target.value)}><option value="">Selecionar projeto</option>{projectList.map(p=><option key={p.id} value={p.id}>{p.name} ({p.id.slice(0,12)}){p.state==='active'?'':p.state==='archived'?' · Arquivado':' · Lixeira'}</option>)}</select><select aria-label="Versão do projeto" disabled={!project} value={revisionSelected} onChange={e=>setRevisionSelected(e.target.value)}><option value="">Última versão</option>{project?.versions.map(v=><option key={v.revision} value={String(v.revision)}>v{v.revision} · {new Date(v.createdAt).toLocaleString('pt-BR')}</option>)}</select><button disabled={!project} onClick={openRevision}>Abrir versão</button><button disabled={!project||project.state!=='active'} onClick={appendRevision}>Salvar nova versão</button><button disabled={!project||project.state!=='active'} onClick={renameProject}>Renomear projeto</button><button disabled={!project||project.state!=='active'} onClick={()=>void changeProjectState('archived')}>Arquivar projeto</button><button disabled={!project||project.state==='trash'} onClick={()=>void changeProjectState('trash')}>Mover para lixeira</button><button disabled={!project||project.state==='active'} onClick={()=>void changeProjectState('active')}>Restaurar projeto</button><button disabled={!autoEnabled&&(!project||project.state!=='active')} onClick={()=>autoEnabled?stopAuto():startAuto()}>{autoEnabled?'Desativar versões automáticas':'Ativar versões automáticas'}</button><label><input type="checkbox" checked={draftEnabled} onChange={e=>enableDrafts(e.target.checked)}/>Rascunho automático</label><select aria-label="Rascunhos locais recuperáveis" value={draftKeySelected} onChange={e=>setDraftKeySelected(e.target.value)}><option value="">Selecionar rascunho</option>{drafts.map(draft=><option key={draft.key} value={draft.key}>{new Date(draft.updatedAt).toLocaleString('pt-BR')} ({draft.key.slice(-8)})</option>)}</select><button disabled={!draftKeySelected} onClick={openDraft}>Recuperar rascunho</button><button disabled={!draftKeySelected} onClick={removeDraft}>Excluir rascunho</button><button disabled={!project} onClick={exportProjectBackup}>Exportar backup do projeto</button><label>Importar backup do projeto <input type="file" accept=".json,application/json" onChange={e=>{const input=e.currentTarget;const file=input.files?.[0];input.value='';if(file)void importProjectBackup(file)}}/></label>{invalidProjects>0&&<span role="status">{invalidProjects} projeto(s) inválido(s) preservado(s) no armazenamento</span>}<button onClick={()=>{try{const snapshot=current();if(dragStart.current||snapshot.nodes.some(node=>node.dragging||node.resizing)){msg('Conclua a movimentação ou o redimensionamento antes de exportar');return}if(!valid(snapshot))throw Error();const raw=JSON.stringify(persistentDiagram(snapshot));if(new Blob([raw]).size>=5000000)throw Error();download(raw,'application/json','diagrama.json')}catch{msg('Falha ao exportar JSON')}}}>Exportar JSON</button><label>Importar JSON <input type="file" accept=".json" onChange={async e=>{const input=e.currentTarget;const f=input.files?.[0];input.value='';if(!f)return;if(gestureActive()){msg('Conclua a movimentação ou o redimensionamento antes de importar');return}const request=++importSequence.current;try{const baseline=JSON.stringify(persistentDiagram(current()));if(f&&f.size<5000000){const raw=await f.text();if(request!==importSequence.current)return;if(JSON.stringify(persistentDiagram(current()))!==baseline||dragStart.current||current().nodes.some(node=>node.dragging||node.resizing)){msg('Importação cancelada: o projeto foi alterado durante a leitura');return}load(raw)}else msg('Arquivo muito grande ou ausente')}catch{if(request===importSequence.current)msg('Falha ao ler arquivo')}}}/></label><button onClick={()=>{try{const snapshot=current();if(dragStart.current||snapshot.nodes.some(node=>node.dragging||node.resizing)){msg('Conclua a movimentação ou o redimensionamento antes de exportar');return}if(!valid(snapshot))throw Error();download(exportSvg(snapshot),'image/svg+xml','diagrama.svg')}catch{msg('Falha ao exportar SVG')}}}>Exportar SVG</button><select aria-label="Tipo de conector" value={connector} onChange={e=>setConnector(e.target.value)}>{connectors.map(c=><option key={c}>{c}</option>)}</select><button onClick={undo}>Desfazer</button><button onClick={redo}>Refazer</button><button onClick={()=>{const d=current();const sizes=d.nodes.map(n=>geometry(n.data));const cell=Math.max(150,...sizes.map(g=>Math.hypot(g.width,g.height)))+30;const nodes=d.nodes.map((n,i)=>({...n,position:{x:80+i%5*cell,y:80+Math.floor(i/5)*cell}}));if(nodes.some((n,i)=>n.position.x!==d.nodes[i].position.x||n.position.y!==d.nodes[i].position.y))change({...d,nodes})}}>Organizar</button></header><section><aside><h2>Componentes</h2>{['Início','Processo','Decisão','Fim','Servidor','Switch','Firewall','CLP','Sensor','Motor'].map(x=><button key={x} onClick={()=>add(x)}>{x}</button>)}</aside><article><ReactFlow nodeTypes={nodeTypes} edgeTypes={edgeTypes} nodes={d.nodes} edges={d.edges} onNodeDragStart={(_,node,nodes)=>{textSession.current=null;const ids=new Set([node.id,...nodes.map(n=>n.id)]);const snapshot=current();dragStart.current=null;try{dragStart.current=structuredClone({nodes:snapshot.nodes.filter(n=>ids.has(n.id)),edges:[]})}catch{invalidateHistory();msg('Histórico limpo: não foi possível registrar o estado anterior à movimentação')}}} onNodeDragStop={()=>{if(dragStart.current){const before=dragStart.current;dragStart.current=null;const byId=new Map(current().nodes.map(n=>[n.id,n]));const originalById=new Map(before.nodes.map(n=>[n.id,n]));const latest=current();const previous={...latest,nodes:latest.nodes.map(n=>{const original=originalById.get(n.id);return original?{...n,position:original.position,dragging:false}:n})};if(before.nodes.some(n=>{const after=byId.get(n.id);return after&&(after.position.x!==n.position.x||after.position.y!==n.position.y)})){if(!valid(previous)){invalidateHistory();msg('Não foi possível recuperar o estado anterior à movimentação');return}if(!recordHistory(persistentDiagram(previous))){set(previous);msg('Movimentação cancelada: não foi possível registrar o histórico')}}}}} onNodesChange={(c:NodeChange[])=>{if(gestureActive()&&c.some(x=>x.type==='remove'||x.type==='add'||x.type==='replace')){msg('Conclua a movimentação ou o redimensionamento antes de editar');return}const before=current();const nodes=applyNodeChanges(c,before.nodes);const ids=new Set(nodes.map(n=>n.id));const next={nodes,edges:before.edges.filter(e=>ids.has(e.source)&&ids.has(e.target))};if(!valid(next)){msg('Alteração inválida');return}if(c.some(x=>x.type==='remove'||x.type==='add'||x.type==='replace')&&JSON.stringify(persistentDiagram(before))!==JSON.stringify(persistentDiagram(next))){textSession.current=null;if(!recordHistory(persistentDiagram(before)))return}set(next);if(selected!==null&&!ids.has(selected))select(null)}} onEdgesChange={(c:EdgeChange[])=>{if(gestureActive()&&c.some(x=>x.type!=='select')){msg('Conclua a movimentação ou o redimensionamento antes de editar');return}const before=current();const next={...before,edges:applyEdgeChanges(c,before.edges)};if(!valid(next)){msg('Alteração inválida');return}if(c.some(x=>x.type!=='select')&&JSON.stringify(persistentDiagram(before))!==JSON.stringify(persistentDiagram(next))){textSession.current=null;if(!recordHistory(persistentDiagram(before)))return}set(next)}} onConnect={(c:Connection)=>{const latest=current();if(latest.edges.length>=5000){msg('Limite de 5.000 conexões atingido');return}if(!latest.nodes.some(n=>n.id===c.source)||!latest.nodes.some(n=>n.id===c.target))return;try{const edges=addEdge({...c,id:crypto.randomUUID(),type:connector},latest.edges);if(edges.length!==latest.edges.length)change({...latest,edges})}catch{msg('Falha ao criar conexão')}}} onNodeClick={(_,n)=>select(n.id)} onPaneClick={()=>select(null)} fitView><Background/><Controls/><MiniMap/></ReactFlow></article><aside><h2>Propriedades</h2>{n&&<><label>Texto<input key={n.id} value={String(n.data.label)} onFocus={()=>{textSession.current={id:n.id,recorded:false}}} onBlur={()=>{textSession.current=null}} onChange={e=>{if(gestureActive()){msg('Conclua a movimentação ou o redimensionamento antes de editar');return}const label=e.target.value;const latest=current();const original=latest.nodes.find(x=>x.id===n.id);if(!original||original.data.label===label)return;const next={...latest,nodes:latest.nodes.map(x=>x.id===n.id?{...x,data:{...x.data,label}}:x)};if(!valid(next)){msg('Alteração inválida');return}if(textSession.current?.id!==n.id)textSession.current={id:n.id,recorded:false};if(!textSession.current.recorded){if(!recordHistory(persistentDiagram(latest)))return;if(textSession.current)textSession.current.recorded=true}set(next)}}/></label><label>Forma<select value={geometry(n.data).shape} onChange={e=>editNode(n.id,x=>({...x,type:'shape',style:{...x.style,width:geometry(x.data).width,height:geometry(x.data).height},data:{...x.data,shape:e.target.value}}))}>{shapes.map(v=><option key={v}>{v}</option>)}</select></label><label>Rotação<input type="number" min={-360} max={360} value={geometry(n.data).rotation} onChange={e=>{if(e.target.value.trim()==='')return;const v=Number(e.target.value);if(Number.isFinite(v)&&Math.abs(v)<=360)editNode(n.id,x=>({...x,data:{...x.data,rotation:v}}))}}/></label><label>Cor<input type="color" value={geometry(n.data).color} onChange={e=>editNode(n.id,x=>({...x,style:x.type==='shape'?Object.fromEntries(Object.entries(x.style??{}).filter(([key])=>key!=='backgroundColor')):{...x.style,backgroundColor:e.target.value},data:{...x.data,color:e.target.value}}))}/></label><button onClick={()=>{const latest=current();if(latest.nodes.length>=1000){msg('Limite de 1.000 objetos atingido');return}const source=latest.nodes.find(x=>x.id===n.id);if(!source)return;try{change({...latest,nodes:[...latest.nodes,{...structuredClone(persistentDiagram({nodes:[source],edges:[]}).nodes[0]),id:crypto.randomUUID(),selected:false,dragging:false,resizing:false,position:{x:Math.min(1e7,source.position.x+40),y:Math.min(1e7,source.position.y+40)}}]})}catch{msg('Falha ao duplicar objeto')}}}>Duplicar</button><button onClick={()=>{const d=current();if(!d.nodes.some(x=>x.id===n.id))return;if(change({nodes:d.nodes.filter(x=>x.id!==n.id),edges:d.edges.filter(e=>e.source!==n.id&&e.target!==n.id)}))select(null)}}>Excluir</button></>}</aside></section><footer role="status" aria-live="polite" aria-atomic="true">{d.nodes.length.toLocaleString('pt-BR')} {d.nodes.length===1?'objeto':'objetos'} · {d.edges.length.toLocaleString('pt-BR')} {d.edges.length===1?'conexão':'conexões'} · {status}</footer></main></ResizeHistoryContext.Provider>};createRoot(document.getElementById('root')!).render(<QueryClientProvider client={remoteQueryClient}><App/></QueryClientProvider>);
