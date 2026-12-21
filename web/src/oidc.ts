/// <reference types="vite/client" />
import {remoteRequest,type RemoteSession} from './remote';

const PENDING='axe-diagram:oidc:pending:v1';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX=/^[0-9a-f]{64}$/;
type Pending={state:string;verifier:string;organizationId:string;createdAt:number;issuer:string;clientId:string;redirectUri:string};
export type AuthenticatedSession=RemoteSession&{expiresAt:number};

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
 const payload:unknown=await response.json();
 if(!payload||typeof payload!=='object')throw Error('Resposta OIDC inválida');
 const token=payload as Record<string,unknown>;
 if(typeof token.access_token!=='string'||token.access_token.length>16377||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token.access_token)||typeof token.token_type!=='string'||token.token_type.toLowerCase()!=='bearer'||typeof token.expires_in!=='number'||!Number.isFinite(token.expires_in)||token.expires_in<=0)throw Error('Credencial OIDC inválida');
 const session={organizationId:p.organizationId,subject:'',accessToken:token.access_token};
 // Never trust browser-decoded JWT claims. The API verifies signature, issuer, audience and membership.
 const expiresAt=Date.now()+Math.min(token.expires_in,86400)*1000;
 const identity=await remoteRequest(session,'session');
 if(!identity||typeof identity!=='object'||!('subject' in identity)||typeof identity.subject!=='string'||!identity.subject||!('organizationId' in identity)||typeof identity.organizationId!=='string'||identity.organizationId.toLowerCase()!==p.organizationId.toLowerCase())throw Error('Identidade ou organização não confirmada');
 return {...session,subject:identity.subject,organizationId:identity.organizationId,expiresAt};
}
