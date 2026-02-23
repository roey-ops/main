export async function requireAdminAuth(request, reply) {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) {
    return reply.code(503).send({ error: 'admin disabled: ADMIN_TOKEN not set' });
  }

  const auth = String(request.headers.authorization || '');
  const [scheme, token] = auth.split(' ');

  if (scheme !== 'Bearer' || token !== expected) {
    return reply.code(401).send({ error: 'unauthorized' });
  }

  return undefined;
}
