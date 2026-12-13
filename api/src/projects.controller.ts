import { BadRequestException, Body, ConflictException, Controller, Get, Header, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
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
  @Get('projects') @Header('Cache-Control','no-store')
  async projects(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string) {
    return this.repo.listProjects(await this.scope(req,raw,'viewer'));
  }
  @Post('projects')
  async create(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Body() body:unknown) {
    const org=await this.scope(req,raw,'editor');
    return this.repo.createProject(org,parse(contracts.createProject,body).name);
  }
  @Get('projects/:projectId/diagrams') @Header('Cache-Control','no-store')
  async diagrams(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Param('projectId') project:string) {
    return this.repo.listDiagrams(await this.scope(req,raw,'viewer'),parse(contracts.resourceId,project));
  }
  @Post('projects/:projectId/diagrams')
  async createDiagram(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Param('projectId') project:string,@Body() body:unknown) {
    const org=await this.scope(req,raw,'editor');const data=parse(contracts.createDiagram,body);
    const result=await this.repo.createDiagram(org,parse(contracts.resourceId,project),data.name,data.content);
    if(!result) throw new ConflictException('Projeto indisponível');
    return result;
  }
  @Put('diagrams/:diagramId')
  async save(@Req() req: AuthenticatedRequest,@Param('organizationId') raw:string,@Param('diagramId') diagram:string,@Body() body:unknown) {
    const org=await this.scope(req,raw,'editor');const data=parse(contracts.saveDiagram,body);
    const result=await this.repo.saveRevision(org,parse(contracts.resourceId,diagram),data.expectedRevision,data.content);
    if(!result) throw new ConflictException('Diagrama indisponível ou revisão desatualizada');
    return result;
  }
}
