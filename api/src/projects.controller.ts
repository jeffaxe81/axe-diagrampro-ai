import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { DiagramRepository } from './db/repository';
import { IdentityGuard, subject, type AuthenticatedRequest } from './security/guard';
import { ResourceAuthorization } from './security/authorization';
import * as contracts from './contracts';
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException('Dados inválidos');
  return result.data;
}
// Organization-wide access only; finer resource policies must precede sharing.
@Controller('organizations/:organizationId')
@UseGuards(IdentityGuard)
export class ProjectsController {
  constructor(private readonly repo: DiagramRepository, private readonly auth: ResourceAuthorization) {}
  private async scope(req: AuthenticatedRequest, raw: string, relation: 'viewer'|'editor') {
    const id = parse(contracts.organizationId, raw);
    await this.auth.require(subject(req), relation, 'organization:'+id);
    return id;
  }
  @Header('Cache-Control','no-store')
  @Get('session')
  async session(@Req() req:AuthenticatedRequest,@Param('organizationId') raw:string) {
    const organizationId=await this.scope(req,raw,'viewer');
    return {subject:subject(req),organizationId};
  }
  @Header('Cache-Control','no-store')
  @Get('projects')
  async projects(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string) {
    return this.repo.listProjects(await this.scope(req,raw,'viewer'));
  }
  @Header('Cache-Control','no-store')
  @Post('projects')
  async create(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Body() body:unknown) {
    const org=await this.scope(req,raw,'editor');
    const data=parse(contracts.createProject,body);
    const result=await this.repo.createProject(org,data.name,subject(req),data.requestId);
    if(!result)throw new ConflictException('Chave de criação reutilizada com dados diferentes');
    return result;
  }
  @Header('Cache-Control','no-store')
  @Get('projects/:projectId/diagrams')
  async diagrams(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Param('projectId') project:string) {
    return this.repo.listDiagrams(await this.scope(req,raw,'viewer'),parse(contracts.resourceId,project));
  }
  @Header('Cache-Control','no-store')
  @Post('projects/:projectId/diagrams')
  async createDiagram(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Param('projectId') project:string,@Body() body:unknown) {
    const org=await this.scope(req,raw,'editor');const data=parse(contracts.createDiagram,body);
    const result=await this.repo.createDiagram(org,parse(contracts.resourceId,project),data.name,data.content,subject(req),data.requestId);
    if(!result) throw new ConflictException('Projeto indisponível ou chave de criação reutilizada com dados diferentes');
    return result;
  }
  @Header('Cache-Control','no-store')
  @Get('diagrams/:diagramId')
  async diagram(@Req() req:AuthenticatedRequest,@Param('organizationId') raw:string,@Param('diagramId') diagram:string) {
    const result=await this.repo.getDiagram(await this.scope(req,raw,'viewer'),parse(contracts.resourceId,diagram));
    if(!result)throw new NotFoundException('Diagrama indisponível');
    return result;
  }
  @Header('Cache-Control','no-store')
  @Get('diagrams/:diagramId/revisions')
  async revisions(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Param('diagramId') diagram:string) {
    return this.repo.listRevisions(await this.scope(req,raw,'viewer'),parse(contracts.resourceId,diagram));
  }
  @Header('Cache-Control','no-store')
  @Get('diagrams/:diagramId/revisions/:revision')
  async revision(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Param('diagramId') diagram:string,@Param('revision') revision:string) {
    const org=await this.scope(req,raw,'viewer');
    const number=parse(z.string().regex(/^[1-9][0-9]{0,9}$/).transform(Number).pipe(z.number().int().min(1).max(2147483647)),revision);
    const result=await this.repo.getRevision(org,parse(contracts.resourceId,diagram),number);
    if(!result)throw new NotFoundException('Revisão indisponível');
    return result;
  }
  @Header('Cache-Control','no-store')
  @Put('diagrams/:diagramId')
  async save(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Param('diagramId') diagram:string,@Body() body:unknown) {
    const org=await this.scope(req,raw,'editor');const data=parse(contracts.saveDiagram,body);
    const result=await this.repo.saveRevision(org,parse(contracts.resourceId,diagram),data.expectedRevision,data.content);
    if(!result) throw new ConflictException('Diagrama indisponível ou revisão desatualizada');
    return result;
  }
}
