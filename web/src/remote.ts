import { QueryClient, useQuery } from '@tanstack/react-query';
export const remoteQueryClient = new QueryClient({defaultOptions:{queries:{retry:false,staleTime:0},mutations:{retry:false}}});
export interface RemoteSession { organizationId:string; subject:string; accessToken:string }
export async function remoteRequest(session:RemoteSession,path:string,signal?:AbortSignal) {
  if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path)) throw new Error('Caminho de consulta inválido');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(session.organizationId)) throw new Error('Organização inválida');
  if (!session.accessToken || /[\s\u0000-\u001f\u007f]/.test(session.accessToken)) throw new Error('Credencial inválida');
  const response=await fetch('/api/organizations/'+encodeURIComponent(session.organizationId)+'/'+path,{headers:{Authorization:'Bearer '+session.accessToken},signal,cache:'no-store',credentials:'omit',redirect:'error'});
  if(!response.ok) throw new Error('Falha na consulta ('+response.status+')');
  return response.json() as Promise<unknown>;
}
export function useRemoteProjects(session:RemoteSession|null) {
  return useQuery({queryKey:['projects',session?.subject,session?.organizationId],enabled:!!session,queryFn:({signal})=>{if(!session) throw new Error('Sessão indisponível');return remoteRequest(session,'projects',signal)}});
}
// Call on logout or identity change before enabling another session.
export function clearRemoteSession(){void remoteQueryClient.cancelQueries();remoteQueryClient.clear()}
