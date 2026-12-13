import { z } from 'zod';
const name = z.string().trim().min(1).max(200);
const id = z.string().uuid();
const node = z.object({id:z.string().min(1).max(200),position:z.object({x:z.number().finite().min(-1e7).max(1e7),y:z.number().finite().min(-1e7).max(1e7)}),data:z.record(z.string(),z.unknown())}).passthrough();
const edge = z.object({id:z.string().min(1).max(200),source:z.string(),target:z.string()}).passthrough();
export const diagramContent = z.object({nodes:z.array(node).max(10000),edges:z.array(edge).max(20000)}).strict().superRefine((d,ctx)=>{
  const ids = new Set(d.nodes.map(n=>n.id));
  if(ids.size!==d.nodes.length || new Set(d.edges.map(e=>e.id)).size!==d.edges.length || d.edges.some(e=>!ids.has(e.source)||!ids.has(e.target))) ctx.addIssue({code:'custom',message:'Identificadores ou conexões inválidos'});
});
export const organizationId = id;
export const resourceId = id;
export const createProject = z.object({name}).strict();
export const createDiagram = z.object({name,content:diagramContent}).strict();
export const saveDiagram = z.object({expectedRevision:z.number().int().min(1).max(2147483646),content:diagramContent}).strict();
