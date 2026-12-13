import{describe,it,expect}from'vitest';import{valid}from'./model';describe('diagramas',()=>{it('aceita vazio',()=>expect(valid({nodes:[],edges:[]})).toBe(true));it('rejeita conexão órfã',()=>expect(valid({nodes:[],edges:[{id:'e',source:'a',target:'b'}]})).toBe(false));it('rejeita formato inválido',()=>expect(valid(null)).toBe(false))});

it('rejeita IDs de conexões duplicados',()=>{const nodes=[{id:'a',position:{x:0,y:0},data:{label:'A'}},{id:'b',position:{x:1,y:1},data:{label:'B'}}];const edge={id:'e',source:'a',target:'b'};expect(valid({nodes,edges:[edge,edge]})).toBe(false)});

describe('regressão de importação',()=>{
 const node=()=>({id:'a',position:{x:0,y:0},data:{label:'A'}});
 const edge=()=>({id:'e',source:'a',target:'a'});
 const cases:[string,unknown][]=[
 ['raiz array',[]],['raiz texto','x'],['sem nodes',{edges:[]}],['sem edges',{nodes:[]}],
 ['nodes não array',{nodes:{},edges:[]}],['edges não array',{nodes:[],edges:{}}],
 ['node nulo',{nodes:[null],edges:[]}],['node array',{nodes:[[]],edges:[]}],
 ...Object.entries({id:' ',position:null,data:null,type:'unknown'}).map(([key,value]):[string,unknown]=>['node '+key,{nodes:[{...node(),[key]:value}],edges:[]}]),
 ['id longo',{nodes:[{...node(),id:'a'.repeat(201)}],edges:[]}],
 ['id duplicado',{nodes:[node(),node()],edges:[]}],
 ...[NaN,Infinity,-Infinity,10000001,-10000001].map((x):[string,unknown]=>['posição '+x,{nodes:[{...node(),position:{x,y:0}}],edges:[]}]),
 ...Object.entries({label:42,width:39,height:1001,rotation:361,color:'red',shape:'unknown'}).map(([key,value]):[string,unknown]=>['data '+key,{nodes:[{...node(),data:{...node().data,[key]:value}}],edges:[]}]),
 ['edge nula',{nodes:[node()],edges:[null]}],
 ...Object.entries({id:' ',source:'missing',target:'missing',type:'unknown',sourceHandle:42,targetHandle:42}).map(([key,value]):[string,unknown]=>['edge '+key,{nodes:[node()],edges:[{...edge(),[key]:value}]}]),
 ['edge id longo',{nodes:[node()],edges:[{...edge(),id:'e'.repeat(201)}]}],
 ['limite nodes',{nodes:Array.from({length:1001},(_,i)=>({...node(),id:String(i)})),edges:[]}],
 ['limite edges',{nodes:[node()],edges:Array.from({length:5001},(_,i)=>({...edge(),id:String(i)}))}]
 ];
 it.each(cases)('rejeita %s',(_name,value)=>expect(valid(value)).toBe(false));
 it('aceita geometria nos limites',()=>expect(valid({nodes:[{...node(),data:{label:'A',width:40,height:1000,rotation:-360,color:'#abcdef',shape:'ellipse'}}],edges:[edge()]})).toBe(true));
});
