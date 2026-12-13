// Transport contracts, independent of the editor and database.
export interface CreateProject { name: string }
export interface CreateDiagram { name: string; content: unknown }
export interface SaveDiagram { expectedRevision: number; content: unknown }
export interface DiagramRevision { id: string; diagramId: string; revision: number; createdAt: string }
// Runtime validation and authorization are mandatory at the API boundary.
