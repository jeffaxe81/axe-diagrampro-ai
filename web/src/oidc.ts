/// <reference types="vite/client" />
import {remoteRequest,type RemoteSession} from './remote';

const PENDING='axe-diagram:oidc:pending:v1';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX=/^[0-9a-f]{64}$/;
type Pending={state:string;verifier:string;organizationId:string;createdAt:number;issuer:string;clientId:string;redirectUri:string};
export type AuthenticatedSession=RemoteSession&{expiresAt:number;refreshAt:number;refreshToken?:string};

function config(){
 const issuer=String(import.meta.env.VITE_OIDC_ISSUER??'').replace(/\/+$/,'');
 const clientId=String(import.meta.env.VITE_OIDC_CLIENT_ID??'');
 if(!issuer||!clientId)return null;
 const url=new URL(issuer);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!/^\/.*realms\/[^/]+$/.test(url.pathname)||!/^[a-zA-Z0-9_.-]+$/.test(clientId))throw Error('Configuração OIDC inválida');
 if(!window.isSecureContext)throw Error('Login exige contexto seguro');
 return {issuer,clientId,redirectUri:location.origin+location.pathname};
}
export function oidcAvailable():boolean{try{return config()!==null}catch{return false}}
function randomHex(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')}
async function challenge(verifier:string){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export async function beginLogin(organizationId:string){
 const cfg=config();if(!cfg)throw Error('OIDC não configurado');
 if(!UUID.test(organizationId))throw Error('Organização inválida');
 const state=randomHex(),verifier=randomHex();
 const pending:Pending={...cfg,state,verifier,organizationId,createdAt:Date.now()};
 const url=new URL(cfg.issuer+'/protocol/openid-connect/auth');
 url.search=new URLSearchParams({client_id:cfg.clientId,response_type:'code',response_mode:'query',scope:'openid',redirect_uri:cfg.redirectUri,state,code_challenge:await challenge(verifier),code_challenge_method:'S256'}).toString();
 sessionStorage.setItem(PENDING,JSON.stringify(pending));
 location.assign(url.href);
}
export async function finishLogin():Promise<AuthenticatedSession|null>{
 const url=new URL(location.href);
 if(!url.searchParams.has('code')&&!url.searchParams.has('error'))return null;
 // Consume one authorization attempt; never keep code in the page URL.
 const raw=sessionStorage.getItem(PENDING);
 sessionStorage.removeItem(PENDING);
 const code=url.searchParams.get('code'),state=url.searchParams.get('state'),issuer=url.searchParams.get('iss'),error=url.searchParams.get('error');
 const duplicate=['code','state','iss','error'].some(key=>url.searchParams.getAll(key).length>1);
 for(const key of ['code','state','iss','error','error_description','error_uri','session_state'])url.searchParams.delete(key);
 history.replaceState(null,'',url.pathname+url.search+url.hash);
 const cfg=config();if(!cfg||!raw||duplicate)throw Error('Resposta de login não solicitada');
 const p=JSON.parse(raw) as Partial<Pending>;
 if(!p||p.issuer!==cfg.issuer||p.clientId!==cfg.clientId||p.redirectUri!==cfg.redirectUri||typeof p.state!=='string'||!HEX.test(p.state)||p.state!==state||typeof p.verifier!=='string'||!HEX.test(p.verifier)||typeof p.organizationId!=='string'||!UUID.test(p.organizationId)||typeof p.createdAt!=='number'||!Number.isFinite(p.createdAt)||Date.now()-p.createdAt>600000||p.createdAt>Date.now()||(issuer!==null&&issuer!==cfg.issuer))throw Error('Estado OIDC inválido ou expirado');
 if(error||!code||code.length>4096)throw Error('Login OIDC não concluído');
 const response=await fetch(cfg.issuer+'/protocol/openid-connect/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',client_id:cfg.clientId,code,redirect_uri:cfg.redirectUri,code_verifier:p.verifier}),cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Não foi possível concluir a troca de código');
 return verifiedSession(await response.json(),p.organizationId);
}
async function verifiedSession(payload:unknown,organizationId:string,previous?:AuthenticatedSession,signal?:AbortSignal):Promise<AuthenticatedSession>{
 if(!payload||typeof payload!=='object')throw Error('Resposta OIDC inválida');
 const token=payload as Record<string,unknown>;
 if(typeof token.access_token!=='string'||token.access_token.length>16377||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token.access_token)||typeof token.token_type!=='string'||token.token_type.toLowerCase()!=='bearer'||typeof token.expires_in!=='number'||!Number.isFinite(token.expires_in)||token.expires_in<=0)throw Error('Credencial OIDC inválida');
 if(token.refresh_token!==undefined&&(typeof token.refresh_token!=='string'||!token.refresh_token||token.refresh_token.length>32768||/[\s\u0000-\u001f\u007f]/.test(token.refresh_token)))throw Error('Credencial de renovação inválida');
 const session={organizationId,subject:'',accessToken:token.access_token};
 const now=Date.now(),lifetime=Math.min(token.expires_in,86400)*1000,expiresAt=now+lifetime,refreshAt=expiresAt-Math.min(60000,lifetime/2);
 // The API checks JWT claims and membership; rotated credentials must preserve identity.
 const identity=await remoteRequest(session,'session',signal);
 if(!identity||typeof identity!=='object'||!('subject' in identity)||typeof identity.subject!=='string'||!identity.subject||!('organizationId' in identity)||typeof identity.organizationId!=='string'||identity.organizationId.toLowerCase()!==organizationId.toLowerCase()||(previous&&identity.subject!==previous.subject)||Date.now()>=expiresAt)throw Error('Identidade ou organização não confirmada');
 return {...session,subject:identity.subject,organizationId:identity.organizationId,expiresAt,refreshAt,refreshToken:typeof token.refresh_token==='string'?token.refresh_token:previous?.refreshToken};
}
export async function refreshSession(previous:AuthenticatedSession,signal?:AbortSignal):Promise<AuthenticatedSession>{
 const cfg=config();if(!cfg||!previous.refreshToken)throw Error('Renovação não disponível');
 const response=await fetch(cfg.issuer+'/protocol/openid-connect/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',client_id:cfg.clientId,refresh_token:previous.refreshToken}),cache:'no-store',credentials:'omit',redirect:'error',signal});
 if(!response.ok)throw Error('Renovação não confirmada; entre novamente');
 return verifiedSession(await response.json(),previous.organizationId,previous,signal);
}
export function federatedLogoutUrl():string{
 const cfg=config();if(!cfg)throw Error('OIDC não configurado');
 // Keycloak accepts client_id with an allowlisted post-logout redirect; avoids exposing credentials in the URL.
 const url=new URL(cfg.issuer+'/protocol/openid-connect/logout');
 url.search=new URLSearchParams({client_id:cfg.clientId,post_logout_redirect_uri:cfg.redirectUri}).toString();
 return url.href;
}
