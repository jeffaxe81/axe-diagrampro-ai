type Snapshot<T> = { value: T; bytes: number };

// Budget measures serialized UTF-8 payloads, not actual JavaScript heap usage.
const MAX_ENTRIES = 100;
const MAX_BYTES = 20 * 1024 * 1024;

export class History<T> {
 private past: Snapshot<T>[] = [];
 private future: Snapshot<T>[] = [];
 private bytes = 0;
 get canUndo(){return this.past.length>0}
 get canRedo(){return this.future.length>0}
 clear(){this.past=[];this.future=[];this.bytes=0}
 private snapshot(value:T):Snapshot<T>|undefined {
  try {
   const raw=JSON.stringify(value);
   if(raw===undefined)return undefined;
   const bytes=new TextEncoder().encode(raw).byteLength;
   if(bytes>MAX_BYTES)return undefined;
   return {value:structuredClone(value),bytes};
  } catch {
   // Treat unserializable or unclonable values like oversized snapshots.
   // Callers retain their existing history invalidation policy.
   return undefined;
  }
 }
 private pop(stack:Snapshot<T>[]):Snapshot<T>|undefined {
  const entry=stack.pop();
  if(entry)this.bytes-=entry.bytes;
  return entry;
 }
 private push(stack:Snapshot<T>[],entry:Snapshot<T>){
  stack.push(entry);this.bytes+=entry.bytes;
  while(this.past.length+this.future.length>MAX_ENTRIES||this.bytes>MAX_BYTES){
   // Evict the farthest state, preserving the nearest undo/redo steps.
   const oldest=(stack===this.future&&this.past.length?this.past:this.future.length&&stack===this.past?this.future:stack).shift();
   if(!oldest)break;
   this.bytes-=oldest.bytes;
  }
 }
 record(value:T){
  const entry=this.snapshot(value);
  if(!entry){this.clear();return}
  for(const item of this.future)this.bytes-=item.bytes;
  this.future=[];
  this.push(this.past,entry);
 }
 undo(current:T):T|undefined{
  if(!this.past.length)return undefined;
  const entry=this.snapshot(current);
  if(!entry)return undefined;
  const previous=this.pop(this.past)!;
  this.push(this.future,entry);
  return previous.value;
 }
 redo(current:T):T|undefined{
  if(!this.future.length)return undefined;
  const entry=this.snapshot(current);
  if(!entry)return undefined;
  const next=this.pop(this.future)!;
  this.push(this.past,entry);
  return next.value;
 }
}
