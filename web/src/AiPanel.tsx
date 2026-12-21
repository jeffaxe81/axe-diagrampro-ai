import React,{useEffect,useRef,useState} from 'react';
import {remoteRequest} from './remote';
import type {AuthenticatedSession} from './oidc';
import {valid,type Diagram} from './model';
import {geometry,shapes,connectors} from './geometry';

type Mode='generate'|'suggest';
type Shape=typeof shapes[number];
type Connector=typeof connectors[number];
type Context={nodes:{id:string;label:string;shape:Shape}[];edges:{source:string;target:string;type:Connector}[]};
type Plan={summary:string;nodes:{id:string;label:string;shape:Shape}[];edges:{source:string;target:string;type:Connector}[]};
type Proposal={mode:Mode;baseline:string;generation:number;context:Context;plan:Plan};
type Props={session:AuthenticatedSession;getGeneration:()=>number;readEditor:()=>string;loadEditor:(raw:string)=>boolean};
const newId=/^new-[1-9][0-9]?$/;
const invalidText=(s:string)=>/[\u0000\uD800-\uDFFF]/u.test(s);
function exact(value:unknown,keys:string[]):value is Record<string,unknown>{
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.prototype.hasOwnProperty.call(value,key));
}
function parseEditor(raw:string):Diagram{
 if(new Blob([raw]).size>=5000000)throw Error('Diagrama muito grande');
 const d:unknown=JSON.parse(raw);if(!valid(d))throw Error('Diagrama inválido');return d;
}
function shortLabel(text:string):string{
 return text.replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,120).replace(/[\uD800-\uDFFF]/gu,'').trim()||'Sem rótulo';
}
function contextFor(d:Diagram):Context{
 if(d.nodes.length>100||d.edges.length>200)throw Error('Sugestões disponíveis para até 100 objetos e 200 conexões');
 const alias=new Map(d.nodes.map((n,i)=>[n.id,'existing-'+(i+1)]));
 const nodes=d.nodes.map(n=>({id:alias.get(n.id)!,label:shortLabel(String(n.data.label)),shape:geometry(n.data).shape as Shape}));
 const pairs=new Set<string>(),edges:Context['edges']=[];
 for(const e of d.edges){
  const source=alias.get(e.source),target=alias.get(e.target);if(!source||!target)throw Error('Conexão existente inválida');
  const key=JSON.stringify([source,target]);if(pairs.has(key))continue;pairs.add(key);
  edges.push({source,target,type:(e.type??'default') as Connector});
 }
 return {nodes,edges};
}
function validatePlan(value:unknown,context:Context,mode:Mode):Plan{
 if(!exact(value,['summary','nodes','edges'])||typeof value.summary!=='string'||!value.summary.trim()||value.summary.length>500||invalidText(value.summary)||!Array.isArray(value.nodes)||!Array.isArray(value.edges)||value.nodes.length>30||value.edges.length>60||(mode==='generate'&&!value.nodes.length))throw Error('Resposta da IA inválida');
 const ids=new Set(context.nodes.map(n=>n.id)),nodes:Plan['nodes']=[],edges:Plan['edges']=[];
 for(const n of value.nodes){
  if(!exact(n,['id','label','shape'])||typeof n.id!=='string'||!newId.test(n.id)||ids.has(n.id)||typeof n.label!=='string'||!n.label.trim()||n.label.length>120||/[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(n.label)||typeof n.shape!=='string'||!shapes.includes(n.shape as Shape))throw Error('Componente sugerido inválido');
  ids.add(n.id);nodes.push({id:n.id,label:n.label,shape:n.shape as Shape});
 }
 const pairs=new Set(context.edges.map(e=>JSON.stringify([e.source,e.target])));
 for(const e of value.edges){
  if(!exact(e,['source','target','type'])||typeof e.source!=='string'||typeof e.target!=='string'||e.source===e.target||!ids.has(e.source)||!ids.has(e.target)||typeof e.type!=='string'||!connectors.includes(e.type as Connector))throw Error('Conexão sugerida inválida');
  const pair=JSON.stringify([e.source,e.target]);if(pairs.has(pair))throw Error('Conexão sugerida duplicada');
  pairs.add(pair);edges.push({source:e.source,target:e.target,type:e.type as Connector});
 }
 return {summary:value.summary,nodes,edges};
}
function materialize(proposal:Proposal,current:Diagram):Diagram{
 const plan=validatePlan(proposal.plan,proposal.context,proposal.mode);
 const base=proposal.mode==='suggest'?current:{nodes:[],edges:[]};
 const existing=new Map<string,string>(base.nodes.map((n,i)=>['existing-'+(i+1),n.id]));
 const ids=new Set(base.nodes.map(n=>n.id)),edgeIds=new Set(base.edges.map(e=>e.id));
 const newUnique=(used:Set<string>)=>{const id=crypto.randomUUID();if(used.has(id))throw Error('Identificador duplicado');used.add(id);return id};
 const startX=base.nodes.length?Math.max(80,...base.nodes.map(n=>n.position.x+Math.hypot(geometry(n.data).width,geometry(n.data).height)+200)):80;
 const nodes:Diagram['nodes']=plan.nodes.map((n,i)=>{
  const id=newUnique(ids);existing.set(n.id,id);
  return {id,type:'shape',position:{x:startX+(i%4)*240,y:80+Math.floor(i/4)*130},style:{width:150,height:70},data:{label:n.label,shape:n.shape,width:150,height:70}};
 });
 const edges:Diagram['edges']=plan.edges.map(e=>{
  const source=existing.get(e.source),target=existing.get(e.target);if(!source||!target)throw Error('Extremidade inválida');
  return {id:newUnique(edgeIds),source,target,type:e.type};
 });
 const result={nodes:[...base.nodes,...nodes],edges:[...base.edges,...edges]};
 if(!valid(result))throw Error('Proposta incompatível com o editor ou limites excedidos');
 const raw=JSON.stringify(result);if(new Blob([raw]).size>=5000000)throw Error('Diagrama resultante muito grande');
 return result;
}
export function AiPanel({session,getGeneration,readEditor,loadEditor}:Props){
 const [mode,setMode]=useState<Mode>('generate'),[prompt,setPrompt]=useState(''),[proposal,setProposal]=useState<Proposal|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>{setProposal(null);setBusy(false);return()=>{controller.current?.abort();controller.current=null}},[session]);
 async function propose(){
  if(controller.current||session.expiresAt<=Date.now())return;
  const text=prompt.trim();if(!text||text.length>3000||invalidText(text)){setStatus('Informe uma descrição válida de até 3.000 caracteres');return}
  let baseline:string,context:Context,generation:number;
  try{baseline=readEditor();generation=getGeneration();const current=parseEditor(baseline);context=mode==='suggest'?contextFor(current):{nodes:[],edges:[]}}
  catch(e){setStatus(e instanceof Error?e.message:'Editor indisponível');return}
  if(!confirm(mode==='suggest'?'Enviar a descrição, rótulos abreviados, formas e conexões do diagrama ao provedor OpenAI para obter sugestões? Não envie dados confidenciais.':'Enviar a descrição ao provedor OpenAI para gerar um diagrama? Não inclua dados confidenciais.'))return;
  const ctrl=new AbortController();controller.current=ctrl;setBusy(true);setProposal(null);setStatus('Solicitando proposta de IA…');
  const timeout=setTimeout(()=>ctrl.abort(),30000);
  try{
   const result=await remoteRequest(session,'ai/diagram',ctrl.signal,{method:'POST',body:{mode,prompt:text,context}});
   if(controller.current!==ctrl||ctrl.signal.aborted||session.expiresAt<=Date.now())return;
   const plan=validatePlan(result,context,mode);
   if(getGeneration()!==generation||readEditor()!==baseline){setStatus('Editor alterado durante a solicitação; gere outra proposta');return}
   setProposal({mode,baseline,generation,context,plan});setStatus('Proposta validada; revise antes de aplicar');
  }catch(e){if(controller.current===ctrl)setStatus(ctrl.signal.aborted?'Solicitação interrompida':e instanceof Error?e.message:'Não foi possível gerar a proposta')}
  finally{clearTimeout(timeout);if(controller.current===ctrl){controller.current=null;setBusy(false)}}
 }
 function apply(){
  if(!proposal||busy||session.expiresAt<=Date.now())return;
  try{
   const raw=readEditor();
   if(getGeneration()!==proposal.generation||raw!==proposal.baseline)throw Error('O editor mudou; gere uma nova proposta');
   const next=materialize(proposal,parseEditor(raw));
   if(!confirm(proposal.mode==='suggest'?'Adicionar os componentes e conexões sugeridos?':'Substituir o conteúdo atual pelo diagrama gerado?'))return;
   if(loadEditor(JSON.stringify(next))){setProposal(null);setStatus('Proposta aplicada ao editor; salve se desejar')}
  }catch(e){setStatus(e instanceof Error?e.message:'Não foi possível aplicar proposta')}
 }
 const labels=new Map([...(proposal?.context.nodes??[]),...(proposal?.plan.nodes??[])].map(n=>[n.id,n.label]));
 return <details><summary>Assistente IA de diagramas</summary>
  <label>Operação <select value={mode} disabled={busy} onChange={e=>{setMode(e.target.value as Mode);setProposal(null)}}><option value="generate">Gerar diagrama</option><option value="suggest">Sugerir componentes e conexões</option></select></label>
  <label>Descrição <textarea value={prompt} maxLength={3000} rows={3} disabled={busy} onChange={e=>{setPrompt(e.target.value);setProposal(null)}} placeholder="Descreva o fluxo, os componentes ou a melhoria desejada"/></label>
  <button disabled={busy||!prompt.trim()} onClick={()=>void propose()}>Gerar proposta IA</button>
  <button disabled={!busy} onClick={()=>controller.current?.abort()}>Cancelar solicitação</button>
  {proposal&&<div><strong>Prévia da proposta</strong><p>{proposal.plan.summary}</p>
    <p>{proposal.plan.nodes.length} novos componentes · {proposal.plan.edges.length} conexões</p>
    <ul>{proposal.plan.nodes.map(n=><li key={n.id}>{n.label} ({n.shape})</li>)}</ul>
    <ul>{proposal.plan.edges.map(e=><li key={e.source+'-'+e.target}>{labels.get(e.source)} → {labels.get(e.target)} ({e.type})</li>)}</ul>
    <button disabled={busy||(!proposal.plan.nodes.length&&!proposal.plan.edges.length)} onClick={apply}>Aplicar proposta ao editor</button>
    <button onClick={()=>setProposal(null)}>Descartar proposta</button></div>}
  <span role="status" aria-live="polite">{status}</span>
 </details>;
}
