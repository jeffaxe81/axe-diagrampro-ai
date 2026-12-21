import {defineConfig,loadEnv} from 'vite';
import tailwind from '@tailwindcss/vite';
export default defineConfig(({mode})=>{
 const env=loadEnv(mode,'.','AXE_');
 const target=env.AXE_API_PROXY_TARGET;
 if(!target)return {plugins:[tailwind()]};
 const url=new URL(target);
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('AXE_API_PROXY_TARGET deve ser uma origem HTTP(S)');
 return {plugins:[tailwind()],server:{proxy:{'^/api(?:/|$)':{target:url.origin,changeOrigin:false,rewrite:(path:string)=>path.replace(/^\/api(?=\/|$)/,'')}}}};
});
