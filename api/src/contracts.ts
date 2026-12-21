import { z } from 'zod';
const invalidText = (value: string) => /[\u0000\uD800-\uDFFF]/u.test(value);
const name = z.string().trim().min(1).max(200).refine(value => !invalidText(value), 'Nome contém caractere inválido');
const id = z.string().uuid();
const elementId = z.string().min(1).max(200).refine(value => value.trim().length > 0, 'Identificador vazio');
const node = z.object({id:elementId,position:z.object({x:z.number().finite().min(-1e7).max(1e7),y:z.number().finite().min(-1e7).max(1e7)}),data:z.record(z.string(),z.unknown())}).passthrough();
const edge = z.object({id:elementId,source:elementId,target:elementId}).passthrough();
export const diagramContent = z.object({nodes:z.array(node).max(10000),edges:z.array(edge).max(20000)}).strict().superRefine((d,ctx)=>{
  // PostgreSQL jsonb rejects U+0000 and unpaired UTF-16 surrogates, including in nested keys.
  const pending: unknown[] = [d];
  while (pending.length) {
    const value = pending.pop();
    if (typeof value === 'string' && invalidText(value)) {
      ctx.addIssue({code:'custom',message:'Texto contém caractere inválido'});
      return;
    }
    if (typeof value === 'number' && !Number.isFinite(value)) {
      ctx.addIssue({code:'custom',message:'Número não finito'});
      return;
    }
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (invalidText(key)) {
          ctx.addIssue({code:'custom',message:'Chave contém caractere inválido'});
          return;
        }
        pending.push(child);
      }
    }
  }
  const ids = new Set(d.nodes.map(n=>n.id));
  if(ids.size!==d.nodes.length || new Set(d.edges.map(e=>e.id)).size!==d.edges.length || d.edges.some(e=>!ids.has(e.source)||!ids.has(e.target))) ctx.addIssue({code:'custom',message:'Identificadores ou conexões inválidos'});
});
export const organizationId = id;
export const resourceId = id;
export const createProject = z.object({name,requestId:id}).strict();
export const createDiagram = z.object({name,content:diagramContent,requestId:id}).strict();
export const saveDiagram = z.object({expectedRevision:z.number().int().min(1).max(2147483646),content:diagramContent}).strict();
