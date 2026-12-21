import {createHash} from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
const { projects, diagrams, revisions } = schema;
// Stable RFC 9562 UUIDv8 derived from the authenticated scope and one creation key.
function creationId(...parts:string[]):string {
  const b=createHash('sha256').update(JSON.stringify(parts)).digest().subarray(0,16);
  b[6]=(b[6]&0x0f)|0x80;b[8]=(b[8]&0x3f)|0x80;
  const h=b.toString('hex');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}

// Internal repository only. Callers must authorize the subject and resource first.
export class DiagramRepository {
  constructor(private readonly db: NodePgDatabase<typeof schema>) {}
  listProjects(organizationId: string) {
    return this.db.select().from(projects).where(eq(projects.organizationId, organizationId));
  }
  async createProject(organizationId: string, name: string, subject: string, key: string) {
    const id=creationId('project',organizationId.toLowerCase(),subject,key.toLowerCase());
    return this.db.transaction(async tx=>{
      const [created]=await tx.insert(projects).values({id,organizationId,name}).onConflictDoNothing({target:projects.id}).returning();
      if(created)return created;
      const [existing]=await tx.select().from(projects).where(and(eq(projects.id,id),eq(projects.organizationId,organizationId),eq(projects.name,name))).limit(1);
      return existing??null;
    });
  }
  listDiagrams(organizationId: string, projectId: string) {
    return this.db.select({ diagram: diagrams }).from(diagrams).innerJoin(projects, eq(diagrams.projectId, projects.id))
      .where(and(eq(projects.organizationId, organizationId), eq(projects.id, projectId)));
  }
  async createDiagram(organizationId: string, projectId: string, name: string, content: unknown, subject: string, key: string) {
    const id=creationId('diagram',organizationId.toLowerCase(),subject,projectId.toLowerCase(),key.toLowerCase());
    return this.db.transaction(async tx => {
      const [project] = await tx.select({ id: projects.id }).from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.organizationId, organizationId))).for('update');
      if (!project) return null;
      const [diagram] = await tx.insert(diagrams).values({ id,projectId,name,content }).onConflictDoNothing({target:diagrams.id}).returning();
      if(diagram){
        await tx.insert(revisions).values({diagramId:diagram.id,revision:diagram.revision,content});
        return diagram;
      }
      // Compare the immutable first revision, not the latest edited diagram.
      const [existing]=await tx.select({diagram:diagrams}).from(diagrams).innerJoin(revisions,eq(revisions.diagramId,diagrams.id))
        .where(and(eq(diagrams.id,id),eq(diagrams.projectId,projectId),eq(diagrams.name,name),eq(revisions.revision,1),sql`${revisions.content} = ${JSON.stringify(content)}::jsonb`)).limit(1);
      return existing?.diagram??null;
    });
  }
  async getDiagram(organizationId:string,diagramId:string) {
    const [result]=await this.db.select({diagram:diagrams}).from(diagrams).innerJoin(projects,eq(diagrams.projectId,projects.id))
      .where(and(eq(projects.organizationId,organizationId),eq(diagrams.id,diagramId))).limit(1);
    return result?.diagram??null;
  }
  listRevisions(organizationId: string, diagramId: string) {
    return this.db.select({ revision: revisions.revision, createdAt: revisions.createdAt })
      .from(revisions)
      .innerJoin(diagrams, eq(revisions.diagramId, diagrams.id))
      .innerJoin(projects, eq(diagrams.projectId, projects.id))
      .where(and(eq(projects.organizationId, organizationId), eq(diagrams.id, diagramId)))
      .orderBy(desc(revisions.revision)).limit(100);
  }
  async getRevision(organizationId: string, diagramId: string, revision: number) {
    const [result] = await this.db.select({ diagramId: revisions.diagramId, revision: revisions.revision, content: revisions.content, createdAt: revisions.createdAt })
      .from(revisions)
      .innerJoin(diagrams, eq(revisions.diagramId, diagrams.id))
      .innerJoin(projects, eq(diagrams.projectId, projects.id))
      .where(and(eq(projects.organizationId, organizationId), eq(diagrams.id, diagramId), eq(revisions.revision, revision))).limit(1);
    return result ?? null;
  }
  async saveRevision(organizationId: string, diagramId: string, expectedRevision: number, content: unknown) {
    return this.db.transaction(async tx => {
      const [scope] = await tx.select({ id: projects.id }).from(projects)
        .innerJoin(diagrams, eq(diagrams.projectId, projects.id))
        .where(and(eq(projects.organizationId, organizationId), eq(diagrams.id, diagramId))).for('update');
      if (!scope) return null;
      const [diagram] = await tx.update(diagrams).set({ content, revision: sql`${diagrams.revision} + 1`, updatedAt: new Date() })
        .where(and(eq(diagrams.id, diagramId), eq(diagrams.projectId, scope.id), eq(diagrams.revision, expectedRevision))).returning();
      if (!diagram) return null;
      await tx.insert(revisions).values({ diagramId, revision: diagram.revision, content });
      return diagram;
    });
  }
}
