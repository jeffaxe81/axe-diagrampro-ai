import { Injectable, UnauthorizedException, ServiceUnavailableException } from '@nestjs/common';
import type { createRemoteJWKSet } from 'jose';

@Injectable()
export class IdentityVerifier {
  private jwks?: ReturnType<typeof createRemoteJWKSet>;
  private jwksEndpoint?: string;
  async verify(authorization: string | undefined) {
    const issuer = process.env.OIDC_ISSUER;
    const audience = process.env.OIDC_AUDIENCE;
    const jwksUrl = process.env.OIDC_JWKS_URL;
    if (!issuer || !audience || !jwksUrl) throw new ServiceUnavailableException('Identidade indisponível');
    if (typeof authorization !== 'string' || authorization.length > 16384 || !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/i.test(authorization)) throw new UnauthorizedException();
    try {
      const { createRemoteJWKSet, jwtVerify } = await import('jose');
      const url = new URL(jwksUrl);
      if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('HTTPS required');
      if (!this.jwks || this.jwksEndpoint !== url.href) {
        this.jwks = createRemoteJWKSet(url, { timeoutDuration: 3000 });
        this.jwksEndpoint = url.href;
      }
      const { payload } = await jwtVerify(authorization.slice(7), this.jwks, { issuer, audience, algorithms: ['RS256'], requiredClaims: ['sub','exp','iat'] });
      if (typeof payload.sub !== 'string' || !payload.sub) throw new Error('Missing subject');
      return { subject: payload.sub };
    } catch { throw new UnauthorizedException('Credencial inválida'); }
  }
}
