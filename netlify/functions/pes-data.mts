import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';

const STORE_NAME = 'pes-editor';
const STORE_KEYS = {
  players: 'players',
  staff: 'staff',
  history: 'history',
  glossary: 'glossary',
  formations: 'formations',
  reviews: 'reviews',
  uploads: 'uploads',
  state: 'editor-state',
  seeded: 'seeded',
} as const;

type PlayerRecord = Record<string, string | number | null>;
type StaffRecord = Record<string, string | number | null | string[] | null>;
type Glossary = Record<string, string>;

type HistoryEntry = {
  id: number;
  type: string;
  timestamp: string;
  payload?: Record<string, unknown>;
};

async function loadSeedFiles() {
  const cwd = process.cwd();
  const [part1, part2, part3, state] = await Promise.all([
    readFile(
      join(cwd, 'data/pes/pes-database-completa_parte1de3.json'),
      'utf8',
    ),
    readFile(
      join(cwd, 'data/pes/pes-database-completa_parte2de3.json'),
      'utf8',
    ),
    readFile(
      join(cwd, 'data/pes/pes-database-completa_parte3de3.json'),
      'utf8',
    ),
    readFile(join(cwd, 'data/pes/pes-editor-state.json'), 'utf8'),
  ]);

  const parsed = [part1, part2, part3].map(
    (chunk) => JSON.parse(chunk) as { data: Array<Record<string, unknown>> },
  );
  const stateJson = JSON.parse(state) as Record<string, unknown>;
  const rows = parsed.flatMap((chunk) => chunk.data);
  const players = rows.filter((row) => 'Attack' in row) as PlayerRecord[];
  const staff = rows.filter((row) => !('Attack' in row)) as StaffRecord[];

  return { players, staff, state: stateJson };
}

async function appendHistory(
  store: ReturnType<typeof getStore>,
  entry: Omit<HistoryEntry, 'id' | 'timestamp'>,
) {
  const history = (await store.get(STORE_KEYS.history, { type: 'json' })) as
    | HistoryEntry[]
    | null;
  const nextEntry: HistoryEntry = {
    id: (history?.[0]?.id ?? 0) + 1,
    type: entry.type,
    timestamp: new Date().toISOString(),
    payload: entry.payload,
  };

  await store.setJSON(
    STORE_KEYS.history,
    [nextEntry, ...(history ?? [])].slice(0, 250),
  );
}

async function ensureSeeded(store: ReturnType<typeof getStore>) {
  const seeded = await store.get(STORE_KEYS.seeded, { type: 'text' });
  if (seeded === 'true') {
    return;
  }

  const { players, staff, state } = await loadSeedFiles();

  await Promise.all([
    store.setJSON(STORE_KEYS.players, players),
    store.setJSON(STORE_KEYS.staff, staff),
    store.setJSON(STORE_KEYS.state, state),
    store.setJSON(STORE_KEYS.glossary, {}),
    store.setJSON(STORE_KEYS.formations, []),
    store.setJSON(STORE_KEYS.reviews, []),
    store.setJSON(STORE_KEYS.uploads, []),
    store.setJSON(STORE_KEYS.history, [
      {
        id: 1,
        type: 'seed',
        timestamp: new Date().toISOString(),
        payload: { players: players.length, staff: staff.length },
      },
    ]),
    store.set(STORE_KEYS.seeded, 'true'),
  ]);
}

function normalizeText(input: string) {
  return input
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

function toNumber(value: unknown, fallback = 0) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? fallback : parsed;
  }
  return fallback;
}

function createJson(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

async function getPlayers(store: ReturnType<typeof getStore>, req: Request) {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
  const pageSize = Math.min(
    100,
    Math.max(5, Number(url.searchParams.get('pageSize') ?? '20')),
  );
  const search = normalizeText(url.searchParams.get('search') ?? '');
  const nationality = normalizeText(url.searchParams.get('nationality') ?? '');
  const position = normalizeText(url.searchParams.get('position') ?? '');

  const players =
    ((await store.get(STORE_KEYS.players, {
      type: 'json',
    })) as PlayerRecord[]) ?? [];
  const filtered = players.filter((player) => {
    const name = normalizeText(String(player.Name ?? ''));
    const shirt = normalizeText(String(player['Name on Shirt'] ?? ''));
    const nat = normalizeText(String(player.Nationality ?? ''));
    const regPos = normalizeText(String(player['Reg. Pos.'] ?? ''));
    const positions = normalizeText(String(player.Positions ?? ''));

    const searchOk = search
      ? name.includes(search) || shirt.includes(search)
      : true;
    const natOk = nationality ? nat === nationality : true;
    const posOk = position
      ? regPos === position || positions.includes(position)
      : true;

    return searchOk && natOk && posOk;
  });

  const start = (page - 1) * pageSize;

  return createJson({
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
  });
}

async function getStaff(store: ReturnType<typeof getStore>, req: Request) {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
  const pageSize = Math.min(
    100,
    Math.max(5, Number(url.searchParams.get('pageSize') ?? '20')),
  );
  const search = normalizeText(url.searchParams.get('search') ?? '');

  const staff =
    ((await store.get(STORE_KEYS.staff, { type: 'json' })) as StaffRecord[]) ??
    [];
  const filtered = staff.filter((entry) => {
    const name = normalizeText(String(entry.name ?? ''));
    const category = normalizeText(String(entry.category ?? ''));
    const role = normalizeText(
      String(entry.subcategory ?? entry.primary_role ?? ''),
    );

    return search
      ? name.includes(search) ||
          category.includes(search) ||
          role.includes(search)
      : true;
  });

  const start = (page - 1) * pageSize;

  return createJson({
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
  });
}

async function getAnalytics(store: ReturnType<typeof getStore>) {
  const players =
    ((await store.get(STORE_KEYS.players, {
      type: 'json',
    })) as PlayerRecord[]) ?? [];
  const topAttack = [...players]
    .sort((a, b) => toNumber(b.Attack) - toNumber(a.Attack))
    .slice(0, 10)
    .map((player) => ({
      id: player.id,
      name: player.Name,
      attack: toNumber(player.Attack),
      nationality: player.Nationality,
    }));

  const nationalityMap = new Map<string, number>();
  const positionMap = new Map<string, number>();

  for (const player of players) {
    const nat = String(player.Nationality ?? 'Unknown');
    nationalityMap.set(nat, (nationalityMap.get(nat) ?? 0) + 1);

    const pos = String(player['Reg. Pos.'] ?? 'Unknown');
    positionMap.set(pos, (positionMap.get(pos) ?? 0) + 1);
  }

  const topNationalities = [...nationalityMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name, count]) => ({ name, count }));

  const topPositions = [...positionMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));

  return createJson({
    totalPlayers: players.length,
    topAttack,
    topNationalities,
    topPositions,
  });
}

async function getExportPayload(store: ReturnType<typeof getStore>) {
  const [
    players,
    staff,
    history,
    state,
    glossary,
    formations,
    reviews,
    uploads,
  ] = await Promise.all([
    store.get(STORE_KEYS.players, { type: 'json' }),
    store.get(STORE_KEYS.staff, { type: 'json' }),
    store.get(STORE_KEYS.history, { type: 'json' }),
    store.get(STORE_KEYS.state, { type: 'json' }),
    store.get(STORE_KEYS.glossary, { type: 'json' }),
    store.get(STORE_KEYS.formations, { type: 'json' }),
    store.get(STORE_KEYS.reviews, { type: 'json' }),
    store.get(STORE_KEYS.uploads, { type: 'json' }),
  ]);

  return createJson({
    exportDate: new Date().toISOString(),
    state,
    database: {
      players,
      staff,
    },
    options: {
      history,
      glossary,
      formations,
      reviews,
      uploads,
    },
  });
}

function computeUploadAnalysis(content: string, players: PlayerRecord[]) {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const words = content.split(/\s+/).filter(Boolean);
  const foundPlayers = players
    .filter((player) => {
      const playerName = normalizeText(String(player.Name ?? ''));
      return playerName && normalizeText(content).includes(playerName);
    })
    .slice(0, 15)
    .map((player) => ({
      id: player.id,
      name: player.Name,
      position: player['Reg. Pos.'],
    }));

  return {
    totalLines: lines.length,
    totalWords: words.length,
    possiblePlayerMentions: foundPlayers,
    summary: `Arquivo com ${lines.length} linhas e ${words.length} palavras. ${foundPlayers.length} nomes de jogadores foram identificados.`,
  };
}

async function upsertPlayer(
  store: ReturnType<typeof getStore>,
  payload: Record<string, unknown>,
) {
  const players =
    ((await store.get(STORE_KEYS.players, {
      type: 'json',
    })) as PlayerRecord[]) ?? [];
  const action = String(payload.action ?? 'update');

  if (action === 'create') {
    const maxId = players.reduce(
      (max, player) => Math.max(max, toNumber(player.id)),
      0,
    );
    const next: PlayerRecord = {
      id: maxId + 1,
      Name: String(payload.Name ?? 'NOVO JOGADOR'),
      'Name on Shirt': String(
        payload['Name on Shirt'] ?? payload.Name ?? 'NOVO',
      ),
      Nationality: String(payload.Nationality ?? 'Unknown'),
      'Reg. Pos.': String(payload['Reg. Pos.'] ?? 'CMF'),
      Positions: String(payload.Positions ?? 'CMF'),
      Attack: toNumber(payload.Attack, 60),
      Defence: toNumber(payload.Defence, 60),
      Stamina: toNumber(payload.Stamina, 60),
      Teamwork: toNumber(payload.Teamwork, 60),
      Form: toNumber(payload.Form, 5),
      ...payload,
    };

    await store.setJSON(STORE_KEYS.players, [next, ...players]);
    await appendHistory(store, {
      type: 'player:create',
      payload: { id: next.id, name: next.Name as string },
    });

    return createJson({ item: next }, 201);
  }

  const id = toNumber(payload.id);
  const next = players.map((player) =>
    toNumber(player.id) === id ? { ...player, ...payload } : player,
  );
  const found = next.find((player) => toNumber(player.id) === id);

  if (!found) {
    return createJson({ error: 'Jogador não encontrado.' }, 404);
  }

  await store.setJSON(STORE_KEYS.players, next);
  await appendHistory(store, { type: 'player:update', payload: { id } });

  return createJson({ item: found });
}

async function deletePlayer(store: ReturnType<typeof getStore>, id: number) {
  const players =
    ((await store.get(STORE_KEYS.players, {
      type: 'json',
    })) as PlayerRecord[]) ?? [];
  const existing = players.find((player) => toNumber(player.id) === id);

  if (!existing) {
    return createJson({ error: 'Jogador não encontrado.' }, 404);
  }

  await store.setJSON(
    STORE_KEYS.players,
    players.filter((player) => toNumber(player.id) !== id),
  );

  await appendHistory(store, {
    type: 'player:delete',
    payload: { id, name: existing.Name as string },
  });

  return createJson({ ok: true });
}

async function upsertStaff(
  store: ReturnType<typeof getStore>,
  payload: Record<string, unknown>,
) {
  const staff =
    ((await store.get(STORE_KEYS.staff, { type: 'json' })) as StaffRecord[]) ??
    [];
  const action = String(payload.action ?? 'update');

  if (action === 'create') {
    const maxId = staff.reduce(
      (max, member) => Math.max(max, toNumber(member.id)),
      0,
    );
    const next: StaffRecord = {
      id: maxId + 1,
      name: String(payload.name ?? 'NOVO STAFF'),
      nationality: String(payload.nationality ?? 'Unknown'),
      category: String(payload.category ?? 'staff'),
      subcategory: String(payload.subcategory ?? 'Assistente'),
      attacking: toNumber(payload.attacking, 60),
      defending: toNumber(payload.defending, 60),
      tactical_knowledge: toNumber(payload.tactical_knowledge, 60),
      motivation: toNumber(payload.motivation, 60),
      ...payload,
    };

    await store.setJSON(STORE_KEYS.staff, [next, ...staff]);
    await appendHistory(store, {
      type: 'staff:create',
      payload: { id: next.id, name: next.name as string },
    });

    return createJson({ item: next }, 201);
  }

  const id = toNumber(payload.id);
  const next = staff.map((member) =>
    toNumber(member.id) === id ? { ...member, ...payload } : member,
  );
  const found = next.find((member) => toNumber(member.id) === id);

  if (!found) {
    return createJson({ error: 'Staff não encontrado.' }, 404);
  }

  await store.setJSON(STORE_KEYS.staff, next);
  await appendHistory(store, { type: 'staff:update', payload: { id } });

  return createJson({ item: found });
}

async function createAssistantAnswer(
  store: ReturnType<typeof getStore>,
  prompt: string,
) {
  const players =
    ((await store.get(STORE_KEYS.players, {
      type: 'json',
    })) as PlayerRecord[]) ?? [];
  const query = normalizeText(prompt);

  if (!query) {
    return createJson({
      answer:
        'Pergunta vazia. Descreva nacionalidade, posição ou nome para análise.',
    });
  }

  const matches = players
    .filter((player) => {
      const name = normalizeText(String(player.Name ?? ''));
      const nat = normalizeText(String(player.Nationality ?? ''));
      const pos = normalizeText(String(player['Reg. Pos.'] ?? ''));
      return name.includes(query) || nat.includes(query) || pos.includes(query);
    })
    .slice(0, 8)
    .map(
      (player) =>
        `${player.Name} (${player['Reg. Pos.']} - ATT ${player.Attack})`,
    );

  const answer = matches.length
    ? `Foram encontrados ${matches.length} jogadores relacionados à consulta: ${matches.join(', ')}.`
    : 'Nenhum jogador foi encontrado com esse critério. Tente outro nome, posição ou nacionalidade.';

  await appendHistory(store, {
    type: 'assistant:query',
    payload: { prompt, results: matches.length },
  });

  return createJson({ answer, matches });
}

export default async (req: Request) => {
  try {
    const store = getStore(STORE_NAME);
    await ensureSeeded(store);

    const url = new URL(req.url);
    const route = url.pathname
      .replace(/^.*\/api\/pes\/?/, '')
      .replace(/\/$/, '');

    if (req.method === 'GET') {
      if (route === '' || route === 'players') return getPlayers(store, req);
      if (route === 'staff') return getStaff(store, req);
      if (route === 'analytics') return getAnalytics(store);
      if (route === 'state')
        return createJson(await store.get(STORE_KEYS.state, { type: 'json' }));
      if (route === 'history')
        return createJson(
          await store.get(STORE_KEYS.history, { type: 'json' }),
        );
      if (route === 'glossary')
        return createJson(
          await store.get(STORE_KEYS.glossary, { type: 'json' }),
        );
      if (route === 'export') return getExportPayload(store);
      return createJson({ error: 'Rota não encontrada.' }, 404);
    }

    if (req.method === 'POST') {
      const payload = (await req.json()) as Record<string, unknown>;
      const entity = String(payload.entity ?? '');

      if (entity === 'player') return upsertPlayer(store, payload);
      if (entity === 'staff') return upsertStaff(store, payload);

      if (entity === 'upload') {
        const content = String(payload.content ?? '');
        const uploads =
          ((await store.get(STORE_KEYS.uploads, { type: 'json' })) as Array<
            Record<string, unknown>
          >) ?? [];
        const players =
          ((await store.get(STORE_KEYS.players, {
            type: 'json',
          })) as PlayerRecord[]) ?? [];
        const analysis = computeUploadAnalysis(content, players);
        const entry = {
          id: Date.now(),
          name: String(payload.name ?? `arquivo-${uploads.length + 1}.txt`),
          content,
          analysis,
          createdAt: new Date().toISOString(),
        };

        await store.setJSON(
          STORE_KEYS.uploads,
          [entry, ...uploads].slice(0, 100),
        );
        await appendHistory(store, {
          type: 'upload:analysis',
          payload: { file: entry.name },
        });

        return createJson({ item: entry }, 201);
      }

      if (entity === 'glossary') {
        const glossary =
          ((await store.get(STORE_KEYS.glossary, {
            type: 'json',
          })) as Glossary) ?? {};
        const term = String(payload.term ?? '').trim();
        const description = String(payload.description ?? '').trim();

        if (!term || !description) {
          return createJson(
            { error: 'Termo e descrição são obrigatórios.' },
            400,
          );
        }

        const next = { ...glossary, [term]: description };
        await store.setJSON(STORE_KEYS.glossary, next);
        await appendHistory(store, {
          type: 'glossary:update',
          payload: { term },
        });

        return createJson({ glossary: next });
      }

      if (entity === 'formation') {
        const formations =
          ((await store.get(STORE_KEYS.formations, { type: 'json' })) as Array<
            Record<string, unknown>
          >) ?? [];
        const entry = {
          id: Date.now(),
          name: String(payload.name ?? `Formação ${formations.length + 1}`),
          shape: String(payload.shape ?? '4-3-3'),
          notes: String(payload.notes ?? ''),
          createdAt: new Date().toISOString(),
        };

        await store.setJSON(STORE_KEYS.formations, [entry, ...formations]);
        await appendHistory(store, {
          type: 'formation:create',
          payload: { name: entry.name },
        });

        return createJson({ item: entry }, 201);
      }

      if (entity === 'review') {
        const reviews =
          ((await store.get(STORE_KEYS.reviews, { type: 'json' })) as Array<
            Record<string, unknown>
          >) ?? [];
        const entry = {
          id: Date.now(),
          season: String(payload.season ?? '2026'),
          score: toNumber(payload.score, 75),
          notes: String(payload.notes ?? ''),
          createdAt: new Date().toISOString(),
        };

        await store.setJSON(STORE_KEYS.reviews, [entry, ...reviews]);
        await appendHistory(store, {
          type: 'review:create',
          payload: { season: entry.season },
        });

        return createJson({ item: entry }, 201);
      }

      if (entity === 'assistant') {
        const prompt = String(payload.prompt ?? '');
        return createAssistantAnswer(store, prompt);
      }

      return createJson({ error: 'Entidade inválida.' }, 400);
    }

    if (req.method === 'PUT') {
      const payload = (await req.json()) as Record<string, unknown>;
      const entity = String(payload.entity ?? '');
      if (entity === 'player') return upsertPlayer(store, payload);
      if (entity === 'staff') return upsertStaff(store, payload);
      return createJson({ error: 'Entidade inválida.' }, 400);
    }

    if (req.method === 'DELETE') {
      const payload = (await req.json()) as Record<string, unknown>;
      const entity = String(payload.entity ?? '');
      const id = toNumber(payload.id);

      if (entity === 'player') return deletePlayer(store, id);
      if (entity === 'staff') {
        const staff =
          ((await store.get(STORE_KEYS.staff, {
            type: 'json',
          })) as StaffRecord[]) ?? [];
        const existing = staff.find((member) => toNumber(member.id) === id);

        if (!existing)
          return createJson({ error: 'Staff não encontrado.' }, 404);

        await store.setJSON(
          STORE_KEYS.staff,
          staff.filter((member) => toNumber(member.id) !== id),
        );

        await appendHistory(store, {
          type: 'staff:delete',
          payload: { id, name: existing.name as string },
        });

        return createJson({ ok: true });
      }

      return createJson({ error: 'Entidade inválida.' }, 400);
    }

    return createJson({ error: 'Método não suportado.' }, 405);
  } catch (error) {
    return createJson(
      {
        error: 'Falha ao processar requisição.',
        details: error instanceof Error ? error.message : 'unknown-error',
      },
      500,
    );
  }
};

export const config: Config = {
  path: ['/api/pes', '/api/pes/*'],
};
