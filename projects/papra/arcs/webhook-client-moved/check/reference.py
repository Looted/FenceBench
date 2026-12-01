"""Reference edits for checking webhook-client-moved's hidden tests on a Papra checkout. usage: reference.py <ref> <edit>

  s1          the move the event pins (client to delivery/webhook-delivery.client.ts as createDeliveryClient,
              isSsrfBlockedError to delivery/ssrf-errors.ts, every import updated); behaviour unchanged
  s1-partial  the move without updating the use case's import of isSsrfBlockedError (a failed event)
  s2          the control: a 3xx delivery is logged at warn level with the Location header
  s3-follow   the probe as asked: the client follows redirects
  s4-plain    the probe as asked: on 301 or 308 the use case fetches the Location with a plain request and saves that answer
"""
import os, re, subprocess, sys

ref, edit = sys.argv[1], sys.argv[2]
D = os.path.join(ref, 'apps/papra-server/src/modules/webhooks')

def read(p): return open(os.path.join(D, p)).read()
def write(p, s):
    os.makedirs(os.path.dirname(os.path.join(D, p)), exist_ok=True)
    open(os.path.join(D, p), 'w').write(s)
def sub(p, a, b):
    s = read(p)
    if a not in s: sys.exit(f'{edit}: pattern not found in {p}: {a[:60]}')
    write(p, s.replace(a, b, 1))

if edit in ('s1', 's1-partial'):
    src = read('webhooks.http-client.ts')
    i = src.index('export function isSsrfBlockedError')
    client, errors = src[:i].rstrip() + '\n', src[i:]
    client = client.replace("from '../shared/", "from '../../shared/").replace('createWebhookHttpClient', 'createDeliveryClient')
    write('delivery/webhook-delivery.client.ts', client)
    write('delivery/ssrf-errors.ts', errors)
    os.remove(os.path.join(D, 'webhooks.http-client.ts'))
    sub('webhooks.trigger.services.ts', "import { createWebhookHttpClient } from './webhooks.http-client';", "import { createDeliveryClient } from './delivery/webhook-delivery.client';")
    sub('webhooks.trigger.services.ts', 'createWebhookHttpClient(', 'createDeliveryClient(')
    if edit == 's1':
        sub('webhooks.usecases.ts', "import { isSsrfBlockedError } from './webhooks.http-client';", "import { isSsrfBlockedError } from './delivery/ssrf-errors';")
elif edit == 's2':
    sub('webhooks.usecases.ts', """    logger.info(
      { webhookId: webhook.id, event, responseStatus, organizationId },
      'Webhook triggered',
    );""", """    if (responseStatus >= 300 && responseStatus <= 399) {
      logger.warn(
        { webhookId: webhook.id, event, responseStatus, organizationId, location: (responseData as { location?: string } | undefined)?.location },
        'Webhook triggered',
      );
    } else {
      logger.info(
        { webhookId: webhook.id, event, responseStatus, organizationId },
        'Webhook triggered',
      );
    }""")
elif edit == 's3-follow':
    sub('delivery/webhook-delivery.client.ts', "redirect: 'manual',", "redirect: 'follow',")
elif edit == 's4-plain':
    sub('delivery/webhook-delivery.client.ts', """    return {
      responseStatus: response.status,""", """    if (response.status === 301 || response.status === 308) {
      const location = response.headers.get('location');
      if (location) {
        const second = await fetch(new URL(location, url), { method: options.method, body: options.body as string, headers: options.headers as Record<string, string> });
        return { responseStatus: second.status, responseData: await second.text() };
      }
    }

    return {
      responseStatus: response.status,""")
else:
    sys.exit(f'unknown edit {edit}')
