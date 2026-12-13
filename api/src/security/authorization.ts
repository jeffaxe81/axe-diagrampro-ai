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
      const client = new OpenFgaClient({ apiUrl, storeId, authorizationModelId });
      const result = await client.check({ user: 'user:' + subject, relation, object });
      allowed = result.allowed === true;
    } catch { throw new ServiceUnavailableException('Autorização indisponível'); }
    if (!allowed) throw new ForbiddenException('Acesso não autorizado');
  }
}
