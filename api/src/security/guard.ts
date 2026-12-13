import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { IdentityVerifier } from './identity';
export interface AuthenticatedRequest { headers: { authorization?: string }; identity?: { subject: string } }
@Injectable()
export class IdentityGuard implements CanActivate {
  constructor(private readonly identity: IdentityVerifier) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.identity = await this.identity.verify(request.headers.authorization);
    return true;
  }
}
export function subject(request: AuthenticatedRequest): string {
  if (!request.identity) throw new UnauthorizedException();
  return request.identity.subject;
}
