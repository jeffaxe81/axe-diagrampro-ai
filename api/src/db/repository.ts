import { and, desc, eq, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
const { projects, diagrams, revisions } = schema;

// Internal repository only. Callers must authorize the subject and resource first.
export class DiagramRepository {
  constructor(private readonly db: NodePgDatabase<typeof schema>) {}
  listProjects(organizationId: string) {
    return this.db.select().from(projects).where(eq(projects.organizationId, organizationId));
  }
  async createProject(organizationId: string, name: string) {
    const [project] = await this.db.insert(projects).values({ organizationId, name }).returning();
    return project;
  }
  listDiagrams(organizationId: string, projectId: string) {
    return this.db.select({ diagram: diagrams }).from(diagrams).innerJoin(projects, eq(diagrams.projectId, projects.id))
      .where(and(eq(projects.organizationId, organizationId), eq(projects.id, projectId)));
  }
  async createDiagram(organizationId: string, projectId: string, name: string, content: unknown) {
    return this.db.transaction(async tx => {
      const [project] = await tx.select({ id: projects.id }).from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.organizationId, organizationId))).for('update');
      if (!project) return null;
      const [diagram] = await tx.insert(diagrams).values({ projectId, name, content }).returning();
      await tx.insert(revisions).values({ diagramId: diagram.id, revision: diagram.revision, content });
      return diagram;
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
