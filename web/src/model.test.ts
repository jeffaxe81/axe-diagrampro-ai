import{describe,it,expect}from'vitest';import{valid}from'./model';describe('diagramas',()=>{it('aceita vazio',()=>expect(valid({nodes:[],edges:[]})).toBe(true));it('rejeita conexão órfã',()=>expect(valid({nodes:[],edges:[{id:'e',source:'a',target:'b'}]})).toBe(false));it('rejeita formato inválido',()=>expect(valid(null)).toBe(false))});

it('rejeita IDs de conexões duplicados',()=>{const nodes=[{id:'a',position:{x:0,y:0},data:{label:'A'}},{id:'b',position:{x:1,y:1},data:{label:'B'}}];const edge={id:'e',source:'a',target:'b'};expect(valid({nodes,edges:[edge,edge]})).toBe(false)});
