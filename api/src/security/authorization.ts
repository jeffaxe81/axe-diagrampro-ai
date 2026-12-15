import { Injectable, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { OpenFgaClient } from '@openfga/sdk';

@Injectable()
export class ResourceAuthorization {
  async require(subject: string, relation: 'viewer' | 'editor' | 'owner', object: string): Promise<void> {
    // OpenFGA reserves wildcard and userset syntax; never interpret an OIDC subject as either.
    if (typeof subject !== 'string' || !subject || /[\s*#:\u0000-\u001f\u007f]/u.test(subject)) throw new ForbiddenException('Identidade inválida');
    if (relation !== 'viewer' && relation !== 'editor' && relation !== 'owner') throw new ForbiddenException('Relação inválida');
    if (typeof object !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_]*:[^\s*#:\u0000-\u001f\u007f]+$/u.test(object)) throw new ForbiddenException('Recurso inválido');
    const apiUrl = process.env.OPENFGA_API_URL;
    const storeId = process.env.OPENFGA_STORE_ID;
    const authorizationModelId = process.env.OPENFGA_MODEL_ID;
    if (!apiUrl || !storeId || !authorizationModelId) throw new ServiceUnavailableException('Autorização indisponível');
    let allowed = false;
    try {
      const controller = new AbortController();
      const client = new OpenFgaClient({ apiUrl, storeId, authorizationModelId, baseOptions: { signal: controller.signal }, retryParams: { maxRetry: 0 } });
      // Bound the request's wait time even if the upstream SDK stalls.
      // Abort the underlying HTTP request as well as bounding the caller's wait.
      let deadline: ReturnType<typeof setTimeout> | undefined;
      try {
        const result = await Promise.race([
          client.check({ user: 'user:' + subject, relation, object }),
          new Promise<never>((_, reject) => {
            deadline = setTimeout(() => {
              controller.abort();
              reject(new Error('Authorization deadline exceeded'));
            }, 5000);
          }),
        ]);
        allowed = result.allowed === true;
      } finally {
        if (deadline !== undefined) clearTimeout(deadline);
      }
    } catch { throw new ServiceUnavailableException('Autorização indisponível'); }
    if (!allowed) throw new ForbiddenException('Acesso não autorizado');
  }
}
