import { QueryClient, useQuery } from '@tanstack/react-query';
import { valid, type Diagram } from './model';
export const remoteQueryClient = new QueryClient({defaultOptions:{queries:{retry:false,staleTime:0},mutations:{retry:false}}});
export interface RemoteSession { organizationId:string; subject:string; accessToken:string }
export async function remoteRequest(session:RemoteSession,path:string,signal?:AbortSignal,mutation?:{method:'POST'|'PUT';body:unknown}) {
  if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path)) throw new Error('Caminho de consulta inválido');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(session.organizationId)) throw new Error('Organização inválida');
  if (!session.accessToken || /[\s\u0000-\u001f\u007f]/.test(session.accessToken)) throw new Error('Credencial inválida');
  const response=await fetch('/api/organizations/'+encodeURIComponent(session.organizationId)+'/'+path,{method:mutation?.method??'GET',headers:{Authorization:'Bearer '+session.accessToken,...(mutation?{'Content-Type':'application/json'}:{})},body:mutation?JSON.stringify(mutation.body):undefined,signal,cache:'no-store',credentials:'omit',redirect:'error'});
  if(response.status===409)throw new Error('Conflito de dados ou revisão; consulte o servidor antes de reenviar');
  if(!response.ok) throw new Error('Falha na operação remota ('+response.status+')');
  return response.json() as Promise<unknown>;
}
export function useRemoteProjects(session:RemoteSession|null) {
  return useQuery({queryKey:['projects',session?.subject,session?.organizationId],enabled:!!session,queryFn:({signal})=>{if(!session) throw new Error('Sessão indisponível');return remoteRequest(session,'projects',signal)}});
}
// Call on logout or identity change before enabling another session.
export function clearRemoteSession(){void remoteQueryClient.cancelQueries();remoteQueryClient.clear()}

const uuid=(id:string)=>{if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw Error('Identificador remoto inválido');return id};
function object(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Resposta remota inválida');return value as Record<string,unknown>}
function positiveRevision(value:unknown):number{if(typeof value!=='number'||!Number.isInteger(value)||value<1||value>2147483647)throw Error('Revisão remota inválida');return value}
function name(value:string):string{const result=value.trim();if(!result||result.length>200||/[\u0000\uD800-\uDFFF]/u.test(result))throw Error('Nome remoto inválido');return result}
function content(value:unknown):Diagram{if(!valid(value))throw Error('Diagrama remoto incompatível com o editor');return {nodes:value.nodes,edges:value.edges}}
export interface RemoteDiagram {id:string;name:string;projectId:string;revision:number;content:Diagram}
export interface RemoteRevision {diagramId:string;revision:number;createdAt:string;content:Diagram}
function diagramResult(value:unknown):RemoteDiagram{
 const d=object(value);if(typeof d.id!=='string'||typeof d.projectId!=='string'||typeof d.name!=='string')throw Error('Identificador de diagrama ausente');
 return {id:uuid(d.id),projectId:uuid(d.projectId),name:d.name,revision:positiveRevision(d.revision),content:content(d.content)}
}
async function fetchRemoteDiagramList(session:RemoteSession,projectId:string,signal?:AbortSignal):Promise<RemoteDiagram[]>{
 const result=await remoteRequest(session,'projects/'+uuid(projectId)+'/diagrams',signal);
 if(!Array.isArray(result))throw Error('Lista de diagramas inválida');
 return result.map(item=>{const diagram=diagramResult(object(item).diagram);if(diagram.projectId.toLowerCase()!==projectId.toLowerCase())throw Error('Projeto do diagrama remoto divergente');return diagram});
}
export {fetchRemoteDiagramList};
export async function remoteCreateProject(session:RemoteSession,projectName:string,requestId:string,signal?:AbortSignal):Promise<string>{
 const result=object(await remoteRequest(session,'projects',signal,{method:'POST',body:{name:name(projectName),requestId:uuid(requestId)}}));
 if(typeof result.id!=='string')throw Error('Identificador de projeto ausente');return uuid(result.id);
}
export async function remoteCreateDiagram(session:RemoteSession,projectId:string,diagramName:string,diagram:Diagram,requestId:string,signal?:AbortSignal):Promise<RemoteDiagram>{
 const result=diagramResult(await remoteRequest(session,'projects/'+uuid(projectId)+'/diagrams',signal,{method:'POST',body:{name:name(diagramName),content:content(diagram),requestId:uuid(requestId)}}));
 if(result.projectId.toLowerCase()!==projectId.toLowerCase())throw Error('Projeto do diagrama remoto divergente');
 return result;
}
export async function remoteSaveRevision(session:RemoteSession,diagramId:string,expectedRevision:number,diagram:Diagram,signal?:AbortSignal):Promise<RemoteDiagram>{
 positiveRevision(expectedRevision);if(expectedRevision===2147483647)throw Error('Limite de revisões atingido');
 const result=diagramResult(await remoteRequest(session,'diagrams/'+uuid(diagramId),signal,{method:'PUT',body:{expectedRevision,content:content(diagram)}}));
 if(result.id.toLowerCase()!==diagramId.toLowerCase()||result.revision!==expectedRevision+1)throw Error('Resposta de revisão inconclusiva; consulte o servidor');
 return result;
}
export async function remoteListRevisions(session:RemoteSession,diagramId:string,signal?:AbortSignal):Promise<{revision:number;createdAt:string}[]>{
 const result=await remoteRequest(session,'diagrams/'+uuid(diagramId)+'/revisions',signal);
 if(!Array.isArray(result))throw Error('Lista de revisões inválida');
 return result.map(value=>{const revision=object(value);if(typeof revision.createdAt!=='string'||!Number.isFinite(Date.parse(revision.createdAt)))throw Error('Data de revisão inválida');return {revision:positiveRevision(revision.revision),createdAt:revision.createdAt}});
}
export async function remoteGetRevision(session:RemoteSession,diagramId:string,revision:number,signal?:AbortSignal):Promise<RemoteRevision>{
 const result=object(await remoteRequest(session,'diagrams/'+uuid(diagramId)+'/revisions/'+positiveRevision(revision),signal));
 if(typeof result.diagramId!=='string'||uuid(result.diagramId).toLowerCase()!==diagramId.toLowerCase()||positiveRevision(result.revision)!==revision||typeof result.createdAt!=='string'||!Number.isFinite(Date.parse(result.createdAt)))throw Error('Resposta de revisão inválida');
 return {diagramId:result.diagramId,revision,createdAt:result.createdAt,content:content(result.content)};
}

export type RemoteProject={id:string;name:string};
export async function remoteListProjects(session:RemoteSession,signal?:AbortSignal):Promise<RemoteProject[]>{
 const result=await remoteRequest(session,'projects',signal);
 if(!Array.isArray(result))throw Error('Lista de projetos inválida');
 return result.map(value=>{const p=object(value);if(typeof p.id!=='string'||typeof p.name!=='string'||typeof p.organizationId!=='string'||p.organizationId.toLowerCase()!==session.organizationId.toLowerCase())throw Error('Projeto remoto inválido');return {id:uuid(p.id),name:p.name}});
}
export async function remoteGetDiagram(session:RemoteSession,diagramId:string,signal?:AbortSignal):Promise<RemoteDiagram>{
 const result=diagramResult(await remoteRequest(session,'diagrams/'+uuid(diagramId),signal));
 if(result.id.toLowerCase()!==diagramId.toLowerCase())throw Error('Resposta de diagrama inválida');
 return result;
}
