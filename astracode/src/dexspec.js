// OpenAPI 3.1 ของ OpenDex Public API (เสิร์ฟที่ /v1/dex/openapi.json · ไม่ต้องใช้ key)
const id = { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 }, description: 'Dex id' };
const uuid = name => ({ name, in: 'path', required: true, schema: { type: 'string', format: 'uuid' } });
const intP = name => ({ name, in: 'path', required: true, schema: { type: 'integer', minimum: 1 } });
const ok = (description, schema = { type: 'object' }) => ({ description, content: { 'application/json': { schema } } });
const body = (schema, required = true) => ({ required, content: { 'application/json': { schema } } });
const errs = { 400: { $ref: '#/components/responses/Error' }, 401: { $ref: '#/components/responses/Error' }, 403: { $ref: '#/components/responses/Error' }, 404: { $ref: '#/components/responses/Error' }, 409: { $ref: '#/components/responses/Error' }, 429: { $ref: '#/components/responses/Error' } };
const op = (operationId, summary, extra = {}) => ({ operationId, summary, tags: [extra.tag || 'Dexes'], ...(extra.params ? { parameters: extra.params } : {}), ...(extra.body ? { requestBody: extra.body } : {}), responses: { [extra.status || 200]: ok(extra.ok || 'OK', extra.schema), ...errs } });

const EVENTS = ['task.done', 'task.failed', 'job.planned', 'job.done', 'job.stopped', 'card.created', 'card.decided', 'watch.changed'];

export const DEX_OPENAPI = {
  openapi: '3.1.0',
  info: {
    title: 'Kyber OpenDex API', version: '2.0.0',
    description: 'Run and configure your OpenDex agents from your own code. Every call acts as the owner of the API key, with the same plan limits, daily Dex budgets, job caps and approval rules as the web app. Actions that change or send data still wait for your approval in Kyber unless a rule you set allows them.',
  },
  servers: [{ url: 'https://kyber.hypatir.dev/v1' }],
  security: [{ bearer: [] }],
  tags: [{ name: 'Dexes' }, { name: 'Studio' }, { name: 'Library' }, { name: 'Webhooks' }, { name: 'APIs' }, { name: 'Rules and memory' }],
  paths: {
    '/dex': {
      get: op('listDexes', 'List your Dexes, open cards, approvals, tasks and jobs', { schema: { $ref: '#/components/schemas/Overview' } }),
      post: op('createDex', 'Create a Dex (simple form)', { body: body({ $ref: '#/components/schemas/DexCreate' }), status: 200 }),
    },
    '/dex/{id}': {
      put: op('updateDex', 'Update a Dex (simple form)', { params: [id], body: body({ $ref: '#/components/schemas/DexCreate' }) }),
      delete: op('deleteDex', 'Delete a Dex and its history', { params: [id] }),
    },
    '/dex/{id}/run': { post: op('runDex', 'Give a Dex a task, or run a watcher now when text is empty', { params: [id], body: body({ type: 'object', properties: { text: { type: 'string', maxLength: 120000, description: 'The task. Mention @Name to hand it to a teammate. Up to 8,000 characters, 80,000 for a writer and 120,000 for a translator.' },
      title: { type: 'string' }, source: { type: 'object', description: 'A document to work on: up to 40,000 characters, 80,000 for a writer and 160,000 for a translator', properties: { name: { type: 'string' }, text: { type: 'string' } } },
      chapters: { type: 'integer', minimum: 1, maximum: 5, description: 'Writer only: write this many next chapters, one after the other' }, again: { type: 'boolean', description: 'Character only: answer the last message again' } } }, false) }) },
    '/dex/{id}/story': {
      get: op('getStory', 'Read the notes and the chapter list of a writer, translator or character', { params: [id] }),
      put: op('setStoryNotes', 'Replace the notes. Your version wins over the one the Dex keeps.', { params: [id], body: body({ type: 'object', required: ['notes'], properties: { notes: { type: 'string', maxLength: 6000 } } }) }),
      post: op('resetStory', 'Start a new story or conversation. Finished chapters stay in tasks.', { params: [id], body: body({ type: 'object', required: ['reset'], properties: { reset: { const: true } } }) }),
    },
    '/dex/{id}/story.md': { get: op('getStoryText', 'Read every chapter as one text', { params: [id] }) },
    '/dex/{id}/thread': { get: op('getThread', 'Read the conversation thread of a Dex (0 = all Dexes)', { params: [{ ...id, schema: { type: 'integer', minimum: 0 } }, { name: 'after', in: 'query', schema: { type: 'integer' }, description: 'Only messages after this id' }] }) },
    '/dex/items/{itemId}': { post: op('decideItem', 'Decide a card or approval: approve, discard, back (send back with text), dismiss or instruct. retry runs a failed or stopped task again.', { params: [intP('itemId')], body: body({ type: 'object', required: ['action'], properties: { action: { enum: ['approve', 'discard', 'back', 'dismiss', 'instruct', 'retry'] }, text: { type: 'string', maxLength: 8000 } } }) }) },
    '/dex/items/{itemId}/file': { get: op('getItemFile', 'Read a file of a finished task in full. A long result has its file name in work.name.', { params: [intP('itemId'), { name: 'name', in: 'query', required: true, schema: { type: 'string' } }] }) },
    '/dex/jobs/{jobId}': { post: op('controlJob', 'Start, stop or raise the cap of a team job planned by a Lead. retry runs its failed steps again.', { params: [intP('jobId')], body: body({ type: 'object', required: ['action'], properties: { action: { enum: ['start', 'stop', 'raise', 'retry'] }, cap: { type: 'number', minimum: 1 } } }) }) },

    '/dex/studio': { post: op('createDexStudio', 'Create a Dex with the full Studio config', { tag: 'Studio', status: 201, body: body({ type: 'object', required: ['config'], properties: { config: { $ref: '#/components/schemas/StudioConfig' }, draftId: { type: 'string' } } }) }) },
    '/dex/studio/preview': { post: op('previewPrompt', 'Compile the prompt a Dex would receive, without calling a model', { tag: 'Studio', body: body({ $ref: '#/components/schemas/Draft' }) }) },
    '/dex/studio/test': { post: op('testDraft', 'Run a draft once on a sample. Tools are simulated and nothing is changed or sent; the model call is billed.', { tag: 'Studio', body: body({ $ref: '#/components/schemas/Draft' }) }) },
    '/dex/{id}/studio': {
      get: op('getStudio', 'Read the full Studio config and revision', { tag: 'Studio', params: [id] }),
      put: op('saveStudio', 'Save the Studio config. Send baseRev from your last read; a newer revision returns 409.', { tag: 'Studio', params: [id], body: body({ type: 'object', required: ['baseRev', 'config'], properties: { baseRev: { type: 'integer' }, config: { $ref: '#/components/schemas/StudioConfig' } } }) }),
    },
    '/dex/{id}/versions': { get: op('listVersions', 'List saved revisions', { tag: 'Studio', params: [id] }) },
    '/dex/{id}/versions/{rev}': { get: op('getVersion', 'Read one revision', { tag: 'Studio', params: [id, intP('rev')] }) },
    '/dex/{id}/rollback': { post: op('rollback', 'Restore an earlier revision', { tag: 'Studio', params: [id], body: body({ type: 'object', required: ['baseRev', 'rev'], properties: { baseRev: { type: 'integer' }, rev: { type: 'integer' }, confirm: { type: 'boolean' } } }) }) },
    '/dex/workspace': {
      get: op('getWorkspace', 'Read workspace defaults for every Dex', { tag: 'Studio' }),
      put: op('saveWorkspace', 'Save workspace defaults (model, effort, skills, rules)', { tag: 'Studio', body: body({ type: 'object', required: ['baseRev'], properties: { baseRev: { type: 'integer' }, model: { type: 'string' }, effort: { type: ['string', 'null'] }, skills: { type: 'array' }, rules: { type: 'array' } } }) }),
    },

    '/dex/templates': { get: op('listTemplates', 'List Dex templates', { tag: 'Library' }) },
    '/dex/templates/{template}': { post: op('useTemplate', 'Create a Dex from a template', { tag: 'Library', params: [{ name: 'template', in: 'path', required: true, schema: { type: 'string' } }], body: body({ type: 'object', properties: { version: { type: 'integer' }, values: { type: 'object' }, activate: { type: 'boolean' } } }) }) },
    '/dex/library': { get: op('getLibrary', 'List your skills, bundles and connector operations', { tag: 'Library' }) },
    '/dex/{id}/export': { get: op('exportDex', 'Export a Dex as a portable card (no secrets, history or memory)', { tag: 'Library', params: [id] }) },
    '/dex/{id}/duplicate': { post: op('duplicateDex', 'Duplicate a Dex', { tag: 'Library', params: [id] }) },
    '/dex/import': { post: op('importDex', 'Import a Dex card', { tag: 'Library', body: body({ type: 'object', required: ['card'], properties: { card: { type: 'object' } } }) }) },

    '/dex/{id}/hook': {
      get: op('getWebhook', 'Read the inbound webhook settings and recent deliveries (the URL and secret are never shown again)', { tag: 'Webhooks', params: [id] }),
      put: op('setWebhook', 'Turn the inbound webhook on or off. The first time it is turned on, the response holds the URL and signing secret once.', { tag: 'Webhooks', params: [id], body: body({ type: 'object', properties: { enabled: { type: 'boolean' }, verify: { enum: ['none', 'github', 'signed'] }, mode: { enum: ['card', 'task'] }, instruction: { type: 'string', minLength: 1, maxLength: 2000, description: 'Required for task mode. The fixed instruction the Dex follows for every delivery.' } } }) }),
      delete: op('deleteWebhook', 'Remove the inbound webhook', { tag: 'Webhooks', params: [id] }),
    },
    '/dex/{id}/hook/rotate': { post: op('rotateWebhook', 'Issue a new URL and secret. The old URL stops working at once.', { tag: 'Webhooks', params: [id] }) },
    '/dex/{id}/inputs': { get: op('listInputs', 'Recent inbound deliveries', { tag: 'Webhooks', params: [id] }) },
    '/dex/{id}/inputs/{inputId}': { get: op('getInput', 'Read one inbound payload (kept 7 days)', { tag: 'Webhooks', params: [id, uuid('inputId')] }) },
    '/dex/{id}/subscriptions': {
      get: op('listSubscriptions', 'List outbound event subscriptions', { tag: 'Webhooks', params: [id] }),
      post: op('subscribe', 'Send signed events to your HTTPS endpoint. The secret is shown once.', { tag: 'Webhooks', params: [id], status: 201, body: body({ type: 'object', required: ['url', 'events'], properties: { url: { type: 'string', format: 'uri' }, events: { type: 'array', items: { enum: EVENTS } } } }) }),
    },
    '/dex/{id}/subscriptions/{subId}': { delete: op('unsubscribe', 'Delete a subscription and cancel its pending deliveries', { tag: 'Webhooks', params: [id, intP('subId')] }) },
    '/dex/{id}/subscriptions/{subId}/rotate': { post: op('rotateSubscription', 'Issue a new signing secret', { tag: 'Webhooks', params: [id, intP('subId')] }) },
    '/dex/{id}/deliveries': { get: op('listDeliveries', 'Outbound delivery log', { tag: 'Webhooks', params: [id] }) },
    '/dex/{id}/deliveries/{deliveryId}/retry': { post: op('retryDelivery', 'Requeue a failed delivery', { tag: 'Webhooks', params: [id, uuid('deliveryId')] }) },

    '/dex/apis': {
      get: op('listApis', 'List imported APIs (credentials are never returned)', { tag: 'APIs' }),
      post: op('importApi', 'Save an OpenAPI spec after preview. Send the hash from the preview.', { tag: 'APIs', status: 201, body: body({ type: 'object', required: ['spec', 'hash'], properties: { spec: { type: 'string', description: 'OpenAPI 3.0/3.1 as JSON text, up to 512 KiB' }, origin: { type: 'string' }, hash: { type: 'string' }, name: { type: 'string' }, auth: { $ref: '#/components/schemas/ApiAuth' } } }) }),
    },
    '/dex/apis/preview': { post: op('previewApi', 'Check an OpenAPI spec and list the operations a Dex could call', { tag: 'APIs', body: body({ type: 'object', required: ['spec'], properties: { spec: { type: 'string' }, origin: { type: 'string' } } }) }) },
    '/dex/apis/{apiId}': { get: op('getApi', 'Read one imported API', { tag: 'APIs', params: [intP('apiId')] }), delete: op('deleteApi', 'Remove an imported API and cancel its pending calls', { tag: 'APIs', params: [intP('apiId')] }) },
    '/dex/apis/{apiId}/credential': { put: op('rotateApiCredential', 'Replace the stored credential', { tag: 'APIs', params: [intP('apiId')], body: body({ type: 'object', required: ['auth'], properties: { auth: { $ref: '#/components/schemas/ApiAuth' } } }) }) },
    '/dex/{id}/actions': { get: op('listActions', 'Calls this Dex made to imported APIs that change data, with their status', { tag: 'APIs', params: [id] }) },

    '/dex/{id}/memory': {
      get: op('listMemory', 'Read the notes this Dex remembers (20 at most)', { tag: 'Rules and memory', params: [id] }),
      post: op('addMemory', 'Add a note', { tag: 'Rules and memory', params: [id], body: body({ type: 'object', required: ['text', 'rev'], properties: { text: { type: 'string', maxLength: 240 }, rev: { type: 'integer' }, cardId: { type: 'integer' } } }) }),
    },
    '/dex/{id}/memory/{noteId}': {
      patch: op('editMemory', 'Edit a note', { tag: 'Rules and memory', params: [id, intP('noteId')], body: body({ type: 'object', required: ['text', 'rev'], properties: { text: { type: 'string', maxLength: 240 }, rev: { type: 'integer' } } }) }),
      delete: op('deleteMemory', 'Delete a note', { tag: 'Rules and memory', params: [id, intP('noteId')], body: body({ type: 'object', required: ['rev'], properties: { rev: { type: 'integer' } } }) }),
    },
    '/dex/{id}/decisions': { get: op('listDecisions', 'Audit log of what rules allowed, asked about or denied', { tag: 'Rules and memory', params: [id] }) },
  },
  webhooks: {
    dexEvent: { post: { summary: 'Signed event from a subscription', description: 'Verify X-Dex-Signature: sha256=HMAC-SHA256(secret, X-Dex-Time + "." + X-Dex-Id + "." + raw body). Reject a time more than 300 seconds off. Deduplicate by X-Dex-Id. Failed deliveries retry after 1, 4 and 12 hours.', requestBody: body({ $ref: '#/components/schemas/Event' }), responses: { 200: { description: 'Return any 2xx' } } } },
  },
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer', description: 'Your Kyber API key (sk-astra-...)' } },
    responses: { Error: { description: 'Error', content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'object', properties: { message: { type: 'string' }, type: { type: 'string' } } } } } } } } },
    schemas: {
      Overview: { type: 'object', properties: { allowed: { type: 'boolean' }, dexes: { type: 'array', items: { type: 'object' } }, items: { type: 'array', items: { type: 'object' } }, approvals: { type: 'array', items: { type: 'object' } }, tasks: { type: 'array', items: { type: 'object' } }, jobs: { type: 'array', items: { type: 'object' } } } },
      DexCreate: { type: 'object', required: ['name', 'goal', 'budget'], properties: { name: { type: 'string', maxLength: 36 }, goal: { type: 'string', maxLength: 300 }, role: { enum: ['lead', 'research', 'design', 'site', 'repo', 'inbox', 'writer', 'translator', 'character', 'custom'] }, custom: { type: 'string', maxLength: 8000, description: 'Writer, translator and character: the brief (the setting, the people, the rules, the tone)' }, kind: { enum: ['apps', 'url', 'github', 'watch'] }, watch: { type: 'string' }, budget: { type: 'number', minimum: 1, description: 'Daily budget in baht' }, every: { enum: [1, 3, 6, 24] }, hour: { type: 'integer', minimum: 0, maximum: 23 }, model: { type: 'string', description: 'Model id or "auto"' } } },
      StudioConfig: { type: 'object', description: 'Everything in the Dex Studio. Unknown fields are rejected.', properties: {
        name: { type: 'string' }, goal: { type: 'string' }, role: { type: 'string' }, model: { type: 'string' }, effort: { type: ['string', 'null'], enum: ['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'on', null], description: 'Reasoning effort; levels the chosen model does not support are dropped' },
        temperature: { type: ['number', 'null'], minimum: 0, maximum: 1 }, personality: { type: 'string' }, custom: { type: 'string', description: 'Your own instructions for this Dex' }, tone: { type: 'string' }, language: { type: 'string' }, format: { type: 'string' },
        skills: { type: 'array', items: { type: 'string' } }, tools: { type: 'array', items: { type: 'string' } }, connectors: { type: 'array', items: { type: 'object' } }, rules: { type: 'array', items: { type: 'object' } }, memoryEnabled: { type: 'boolean' },
        api: { type: 'array', maxItems: 5, items: { type: 'integer' }, description: 'Ids of imported APIs this Dex may call' }, subagents: { type: 'integer', minimum: 0, maximum: 4, description: 'Parallel sub-agents per run (0 turns them off)' },
        budget: { type: 'number' }, every: { type: 'integer' }, hour: { type: 'integer' }, scheduled: { type: 'boolean' }, active: { type: 'boolean' } } },
      Draft: { type: 'object', properties: { id: { type: 'integer' }, baseRev: { type: 'integer' }, config: { $ref: '#/components/schemas/StudioConfig' }, sample: { type: 'string' }, draftId: { type: 'string' } } },
      ApiAuth: { type: 'object', required: ['type'], properties: { type: { enum: ['none', 'bearer', 'header'] }, value: { type: 'string', writeOnly: true }, header: { type: 'string', description: 'Header name for type "header", such as X-Api-Key' } } },
      Event: { type: 'object', required: ['id', 'type', 'dexId', 'at'], properties: { id: { type: 'string' }, type: { enum: EVENTS }, dexId: { type: 'integer' }, taskId: { type: 'integer' }, jobId: { type: ['integer', 'null'] }, cardId: { type: 'integer' }, at: { type: 'integer', description: 'Epoch milliseconds' } } },
    },
  },
};
