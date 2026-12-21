import {validGeometry,connectors} from './geometry';
import type {Node,Edge} from '@xyflow/react';
const invalidText=(value:string)=>/[\u0000\uD800-\uDFFF]/u.test(value);
// JSON persistence must not silently convert non-finite numbers or invalid Unicode.
function validJsonValues(root:unknown):boolean {
 const pending:{value:unknown;exit?:boolean}[]=[{value:root}];const active=new WeakSet<object>();const seen=new WeakSet<object>();
 while(pending.length){const frame=pending.pop()!;const v=frame.value;
 if(typeof v==='number'&&!Number.isFinite(v))return false;
 if(typeof v==='bigint'||typeof v==='function'||typeof v==='symbol')return false;
 if(typeof v==='string'&&invalidText(v))return false;
 if(v&&typeof v==='object'){if(frame.exit){active.delete(v);seen.add(v);continue;}if(active.has(v))return false;if(seen.has(v))continue;if(Object.getOwnPropertySymbols(v).length)return false;if(Object.getOwnPropertyNames(v).some(key=>!(Array.isArray(v)&&key==='length')&&!Object.prototype.propertyIsEnumerable.call(v,key)))return false;active.add(v);pending.push({value:v,exit:true});
 if(Array.isArray(v)){for(let i=0;i<v.length;i++)if(!Object.prototype.hasOwnProperty.call(v,i)||v[i]===undefined)return false;for(const key of Object.keys(v)){const index=Number(key);if(!Number.isInteger(index)||index<0||index>=v.length||String(index)!==key)return false;}}
 for(const [k,value] of Object.entries(v)){if(invalidText(k))return false;pending.push({value})}
 }}
 return true;
}
export type Diagram={nodes:Node[],edges:Edge[]};
/** Structural and referential validation shared by import and future AI adapters. */
export function valid(d:unknown):d is Diagram {if(!d||typeof d!=='object'||Array.isArray(d))return false;const {nodes,edges}=d as Diagram;if(!Array.isArray(nodes)||!Array.isArray(edges)||nodes.length>1000||edges.length>5000)return false;for(let i=0;i<edges.length;i++)if(!Object.prototype.hasOwnProperty.call(edges,i))return false;for(let i=0;i<nodes.length;i++)if(!Object.prototype.hasOwnProperty.call(nodes,i))return false;const ids=new Set<string>();for(const n of nodes){if(!n||typeof n!=='object'||Array.isArray(n)||typeof n.id!=='string'||!n.id.trim()||invalidText(n.id)||n.id.length>200||ids.has(n.id)||!n.position||typeof n.position!=='object'||Array.isArray(n.position)||!Number.isFinite(n.position.x)||!Number.isFinite(n.position.y)||Math.abs(n.position.x)>1e7||Math.abs(n.position.y)>1e7||!n.data||typeof n.data!=='object'||typeof n.data.label!=='string'||invalidText(n.data.label)||!validGeometry(n.data)||Array.isArray(n.data)||(n.type!==undefined&&n.type!=='default'&&n.type!=='shape'))return false;/* The editor supports flat diagrams only; React Flow requires parent nodes to exist and precede children. */if(n.parentId!==undefined||n.extent==='parent')return false;const extent=n.extent;if(extent!==undefined&&extent!==null){if(!Array.isArray(extent)||extent.length!==2||![extent[0],extent[1]].every(point=>Array.isArray(point)&&point.length===2&&Number.isFinite(point[0])&&Number.isFinite(point[1]))||extent[0][0]>extent[1][0]||extent[0][1]>extent[1][1])return false;}ids.add(n.id)}if(!validJsonValues({nodes,edges}))return false;const edgeIds=new Set<string>();return edges.every(e=>{if(!e||typeof e!=='object'||Array.isArray(e)||typeof e.id!=="string"||!e.id.trim()||invalidText(e.id)||e.id.length>200||edgeIds.has(e.id)||typeof e.source!=='string'||typeof e.target!=='string'||!ids.has(e.source)||!ids.has(e.target)||(e.sourceHandle!=null&&(typeof e.sourceHandle!=='string'||invalidText(e.sourceHandle)))||(e.targetHandle!=null&&(typeof e.targetHandle!=='string'||invalidText(e.targetHandle)))||(e.type!==undefined&&!connectors.includes(e.type as any)))return false;edgeIds.add(e.id);return true});}
