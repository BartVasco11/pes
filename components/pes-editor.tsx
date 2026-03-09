'use client';

import { useEffect, useMemo, useState } from 'react';

type Player = Record<string, string | number | null>;
type Staff = Record<string, string | number | null | string[] | null>;
type Analytics = {
  totalPlayers: number;
  topAttack: Array<{
    id: number;
    name: string;
    attack: number;
    nationality: string;
  }>;
  topNationalities: Array<{ name: string; count: number }>;
  topPositions: Array<{ name: string; count: number }>;
};

type HistoryEntry = {
  id: number;
  type: string;
  timestamp: string;
  payload?: Record<string, unknown>;
};

type OptionTab =
  | 'upload'
  | 'history'
  | 'smart-search'
  | 'assistant'
  | 'review'
  | 'formation'
  | 'glossary';

const MAIN_TABS = ['Jogadores', 'Staff', 'Busca e Análise', 'Opções'] as const;
const PLAYER_CORE_FIELDS = [
  'Attack',
  'Defence',
  'Stamina',
  'Top speed',
  'Ball control',
  'Teamwork',
  'Form',
] as const;
const TABELA1_FIELDS = [
  'Attack',
  'Defence',
  'Body balance',
  'Stamina',
  'Top speed',
  'Responsiveness',
  'Explosive power',
  'Dribble accuracy',
  'Dribble speed',
  'Short pass accuracy',
  'Short pass speed',
  'Long pass accuracy',
  'Long pass speed',
  'Shot accuracy',
  'Shot power',
  'Free kick accuracy',
  'Swerve',
  'Header Accuracy',
  'Jump',
  'Ball control',
  'Mentality',
  'Keeper skills',
  'Teamwork',
  'Form',
  'Weak foot accuracy',
  'Weak foot frequency',
] as const;

function toNumber(value: unknown, fallback = 0) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? fallback : parsed;
  }
  return fallback;
}

function toText(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
        active
          ? 'border-emerald-700 bg-emerald-700 text-white'
          : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400'
      }`}
    >
      {label}
    </button>
  );
}

export function PesEditor() {
  const [activeTab, setActiveTab] =
    useState<(typeof MAIN_TABS)[number]>('Jogadores');
  const [optionTab, setOptionTab] = useState<OptionTab>('upload');

  const [players, setPlayers] = useState<Player[]>([]);
  const [playersTotal, setPlayersTotal] = useState(0);
  const [playersPage, setPlayersPage] = useState(1);
  const [playerSearch, setPlayerSearch] = useState('');
  const [playerNationality, setPlayerNationality] = useState('');
  const [playerPosition, setPlayerPosition] = useState('');
  const [editingPlayerId, setEditingPlayerId] = useState<number | null>(null);
  const [editingPlayerValues, setEditingPlayerValues] = useState<
    Record<string, string>
  >({});
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [playerModal, setPlayerModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    data: Record<string, string>;
  }>({
    open: false,
    mode: 'create',
    data: {},
  });

  const [staff, setStaff] = useState<Staff[]>([]);
  const [staffPage, setStaffPage] = useState(1);
  const [staffTotal, setStaffTotal] = useState(0);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffView, setStaffView] = useState<Staff | null>(null);
  const [staffModal, setStaffModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    data: Record<string, string>;
  }>({
    open: false,
    mode: 'create',
    data: {},
  });

  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [comparison, setComparison] = useState<{
    first: string;
    second: string;
  }>({ first: '', second: '' });

  const [uploadName, setUploadName] = useState('');
  const [uploadContent, setUploadContent] = useState('');
  const [uploadResults, setUploadResults] = useState<
    Array<Record<string, unknown>>
  >([]);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [smartSearch, setSmartSearch] = useState('');
  const [smartResults, setSmartResults] = useState<Player[]>([]);

  const [assistantPrompt, setAssistantPrompt] = useState('');
  const [assistantMessages, setAssistantMessages] = useState<
    Array<{ id: string; role: 'user' | 'assistant'; content: string }>
  >([]);

  const [reviewForm, setReviewForm] = useState({
    season: '2026',
    score: '80',
    notes: '',
  });
  const [formationForm, setFormationForm] = useState({
    name: '',
    shape: '4-3-3',
    notes: '',
  });
  const [formations, setFormations] = useState<Array<Record<string, unknown>>>(
    [],
  );
  const [reviews, setReviews] = useState<Array<Record<string, unknown>>>([]);

  const [glossary, setGlossary] = useState<Record<string, string>>({});
  const [glossaryForm, setGlossaryForm] = useState({
    term: '',
    description: '',
  });

  const [status, setStatus] = useState<string>('');
  const pageSize = 20;

  const fetchPlayers = async (page = playersPage) => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (playerSearch.trim()) params.set('search', playerSearch.trim());
    if (playerNationality.trim())
      params.set('nationality', playerNationality.trim());
    if (playerPosition.trim()) params.set('position', playerPosition.trim());

    const res = await fetch(`/api/pes/players?${params.toString()}`);
    const json = await res.json();
    setPlayers(json.items ?? []);
    setPlayersTotal(json.total ?? 0);
    setPlayersPage(json.page ?? 1);
    if (!selectedPlayer && json.items?.length) setSelectedPlayer(json.items[0]);
  };

  const fetchStaff = async (page = staffPage) => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (staffSearch.trim()) params.set('search', staffSearch.trim());
    const res = await fetch(`/api/pes/staff?${params.toString()}`);
    const json = await res.json();
    setStaff(json.items ?? []);
    setStaffTotal(json.total ?? 0);
    setStaffPage(json.page ?? 1);
  };

  const fetchAnalytics = async () => {
    const res = await fetch('/api/pes/analytics');
    const json = await res.json();
    setAnalytics(json);
  };

  const fetchHistory = async () => {
    const res = await fetch('/api/pes/history');
    const json = await res.json();
    setHistory(Array.isArray(json) ? json : []);
  };

  const fetchGlossary = async () => {
    const res = await fetch('/api/pes/glossary');
    const json = await res.json();
    setGlossary(json ?? {});
  };

  const fetchExportData = async () => {
    const res = await fetch('/api/pes/export');
    return res.json();
  };

  useEffect(() => {
    fetchPlayers(1);
    fetchStaff(1);
    fetchAnalytics();
    fetchHistory();
    fetchGlossary();
  }, []);

  const totalPlayersPages = Math.max(1, Math.ceil(playersTotal / pageSize));
  const totalStaffPages = Math.max(1, Math.ceil(staffTotal / pageSize));

  const comparisonRows = useMemo(() => {
    const first =
      players.find((player) => String(player.id) === comparison.first) ?? null;
    const second =
      players.find((player) => String(player.id) === comparison.second) ?? null;
    return TABELA1_FIELDS.map((field) => ({
      field,
      first: first?.[field] ?? '-',
      second: second?.[field] ?? '-',
    }));
  }, [comparison, players]);

  async function saveInlinePlayer() {
    if (!editingPlayerId) return;
    const res = await fetch('/api/pes', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        entity: 'player',
        id: editingPlayerId,
        ...editingPlayerValues,
      }),
    });

    if (!res.ok) return setStatus('Falha ao salvar jogador.');
    setStatus('Jogador atualizado.');
    setEditingPlayerId(null);
    setEditingPlayerValues({});
    await Promise.all([
      fetchPlayers(playersPage),
      fetchAnalytics(),
      fetchHistory(),
    ]);
  }

  async function savePlayerModal() {
    const payload = {
      entity: 'player',
      action: playerModal.mode === 'create' ? 'create' : 'update',
      ...playerModal.data,
      id: playerModal.mode === 'edit' ? playerModal.data.id : undefined,
    };

    const res = await fetch('/api/pes', {
      method: playerModal.mode === 'create' ? 'POST' : 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return setStatus('Falha ao salvar jogador.');

    setStatus(
      playerModal.mode === 'create' ? 'Jogador criado.' : 'Jogador atualizado.',
    );
    setPlayerModal({ open: false, mode: 'create', data: {} });
    await Promise.all([fetchPlayers(1), fetchAnalytics(), fetchHistory()]);
  }

  async function deletePlayer(id: number) {
    const res = await fetch('/api/pes', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ entity: 'player', id }),
    });

    if (!res.ok) return setStatus('Falha ao excluir jogador.');
    setStatus('Jogador excluído.');
    await Promise.all([fetchPlayers(1), fetchAnalytics(), fetchHistory()]);
  }

  async function saveStaffModal() {
    const payload = {
      entity: 'staff',
      action: staffModal.mode === 'create' ? 'create' : 'update',
      ...staffModal.data,
      id: staffModal.mode === 'edit' ? staffModal.data.id : undefined,
    };

    const res = await fetch('/api/pes', {
      method: staffModal.mode === 'create' ? 'POST' : 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return setStatus('Falha ao salvar staff.');

    setStatus(
      staffModal.mode === 'create' ? 'Staff criado.' : 'Staff atualizado.',
    );
    setStaffModal({ open: false, mode: 'create', data: {} });
    await Promise.all([fetchStaff(1), fetchHistory()]);
  }

  async function deleteStaff(id: number) {
    const res = await fetch('/api/pes', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ entity: 'staff', id }),
    });

    if (!res.ok) return setStatus('Falha ao excluir staff.');
    setStatus('Staff excluído.');
    await Promise.all([fetchStaff(1), fetchHistory()]);
  }

  async function runSmartSearch() {
    const params = new URLSearchParams({ page: '1', pageSize: '30' });
    if (smartSearch.trim()) params.set('search', smartSearch.trim());
    const res = await fetch(`/api/pes/players?${params.toString()}`);
    const json = await res.json();
    setSmartResults(json.items ?? []);
  }

  async function submitUpload() {
    const res = await fetch('/api/pes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        entity: 'upload',
        name: uploadName,
        content: uploadContent,
      }),
    });

    if (!res.ok) return setStatus('Falha na análise do arquivo.');
    const json = await res.json();
    setUploadResults((prev) => [json.item, ...prev].slice(0, 10));
    setStatus('Arquivo analisado e registrado no histórico.');
    await fetchHistory();
  }

  async function exportState() {
    const data = await fetchExportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pes-editor-export-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function askAssistant() {
    if (!assistantPrompt.trim()) return;
    const prompt = assistantPrompt.trim();
    setAssistantMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-user`, role: 'user', content: prompt },
    ]);
    setAssistantPrompt('');

    const res = await fetch('/api/pes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ entity: 'assistant', prompt }),
    });

    const json = await res.json();
    setAssistantMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-assistant`,
        role: 'assistant',
        content: json.answer ?? 'Sem resposta.',
      },
    ]);
    await fetchHistory();
  }

  async function createReview() {
    const res = await fetch('/api/pes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        entity: 'review',
        season: reviewForm.season,
        score: Number(reviewForm.score),
        notes: reviewForm.notes,
      }),
    });

    if (!res.ok) return setStatus('Falha ao criar revisão.');

    const exportData = await fetchExportData();
    setReviews(exportData.options?.reviews ?? []);
    setReviewForm({ season: '2026', score: '80', notes: '' });
    setStatus('Revisão criada.');
    await fetchHistory();
  }

  async function createFormation() {
    const res = await fetch('/api/pes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        entity: 'formation',
        name: formationForm.name,
        shape: formationForm.shape,
        notes: formationForm.notes,
      }),
    });

    if (!res.ok) return setStatus('Falha ao criar formação.');

    const exportData = await fetchExportData();
    setFormations(exportData.options?.formations ?? []);
    setFormationForm({ name: '', shape: '4-3-3', notes: '' });
    setStatus('Formação criada.');
    await fetchHistory();
  }

  async function saveGlossaryTerm() {
    const res = await fetch('/api/pes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        entity: 'glossary',
        term: glossaryForm.term,
        description: glossaryForm.description,
      }),
    });

    if (!res.ok) return setStatus('Falha ao atualizar glossário.');

    const json = await res.json();
    setGlossary(json.glossary ?? {});
    setGlossaryForm({ term: '', description: '' });
    setStatus('Glossário atualizado.');
    await fetchHistory();
  }

  useEffect(() => {
    if (activeTab === 'Opções') {
      fetchExportData().then((payload) => {
        setFormations(payload.options?.formations ?? []);
        setReviews(payload.options?.reviews ?? []);
        setUploadResults(payload.options?.uploads ?? []);
      });
    }
  }, [activeTab]);

  return (
    <main className="min-h-screen bg-gradient-to-b from-zinc-100 via-white to-zinc-200 p-4 text-zinc-900 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="rounded-2xl border border-zinc-300 bg-white/90 p-6 shadow-sm">
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
            PES 2013 PC
          </p>
          <h1 className="mt-2 text-3xl font-semibold">
            PES Editor - Plataforma de Recriacao de Jogadores Historicos
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Layout e funcionalidades implementadas a partir do anexo de estado:
            jogadores, staff, busca/analise e opcoes com persistencia.
          </p>
          {status ? (
            <p className="mt-2 text-sm font-medium text-emerald-700">
              {status}
            </p>
          ) : null}
        </header>

        <section className="flex flex-wrap gap-2">
          {MAIN_TABS.map((tab) => (
            <TabButton
              key={tab}
              active={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              label={tab}
            />
          ))}
        </section>

        {activeTab === 'Jogadores' ? (
          <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <input
                  value={playerSearch}
                  onChange={(event) => setPlayerSearch(event.target.value)}
                  placeholder="Buscar por nome"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
                <input
                  value={playerNationality}
                  onChange={(event) => setPlayerNationality(event.target.value)}
                  placeholder="Nacionalidade"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
                <input
                  value={playerPosition}
                  onChange={(event) => setPlayerPosition(event.target.value)}
                  placeholder="Posicao"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => fetchPlayers(1)}
                  className="rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white"
                >
                  Buscar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPlayerModal({
                      open: true,
                      mode: 'create',
                      data: {
                        Name: '',
                        'Name on Shirt': '',
                        Nationality: '',
                        'Reg. Pos.': 'CMF',
                        Positions: 'CMF',
                      },
                    })
                  }
                  className="rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white"
                >
                  Adicionar Jogador
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="bg-zinc-100 text-xs uppercase text-zinc-600">
                    <tr>
                      <th className="px-2 py-2">ID</th>
                      <th className="px-2 py-2">Nome</th>
                      <th className="px-2 py-2">Posicao</th>
                      <th className="px-2 py-2">Nacionalidade</th>
                      <th className="px-2 py-2">Attack</th>
                      <th className="px-2 py-2">Defence</th>
                      <th className="px-2 py-2">Acoes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {players.map((player) => {
                      const isEditing = editingPlayerId === Number(player.id);
                      return (
                        <tr
                          key={String(player.id)}
                          className="border-b border-zinc-200"
                        >
                          <td className="px-2 py-2">{String(player.id)}</td>
                          <td className="px-2 py-2">
                            {isEditing ? (
                              <input
                                className="w-full rounded border border-zinc-300 px-2 py-1"
                                value={
                                  editingPlayerValues.Name ??
                                  toText(player.Name)
                                }
                                onChange={(event) =>
                                  setEditingPlayerValues((prev) => ({
                                    ...prev,
                                    Name: event.target.value,
                                  }))
                                }
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedPlayer(player)}
                                className="font-medium text-zinc-900 hover:underline"
                              >
                                {String(player.Name ?? '-')}
                              </button>
                            )}
                          </td>
                          <td className="px-2 py-2">
                            {isEditing ? (
                              <input
                                className="w-full rounded border border-zinc-300 px-2 py-1"
                                value={
                                  editingPlayerValues['Reg. Pos.'] ??
                                  toText(player['Reg. Pos.'])
                                }
                                onChange={(event) =>
                                  setEditingPlayerValues((prev) => ({
                                    ...prev,
                                    'Reg. Pos.': event.target.value,
                                  }))
                                }
                              />
                            ) : (
                              String(player['Reg. Pos.'] ?? '-')
                            )}
                          </td>
                          <td className="px-2 py-2">
                            {String(player.Nationality ?? '-')}
                          </td>
                          <td className="px-2 py-2">
                            {isEditing ? (
                              <input
                                type="number"
                                className="w-20 rounded border border-zinc-300 px-2 py-1"
                                value={
                                  editingPlayerValues.Attack ??
                                  String(player.Attack ?? 0)
                                }
                                onChange={(event) =>
                                  setEditingPlayerValues((prev) => ({
                                    ...prev,
                                    Attack: event.target.value,
                                  }))
                                }
                              />
                            ) : (
                              String(player.Attack ?? '-')
                            )}
                          </td>
                          <td className="px-2 py-2">
                            {isEditing ? (
                              <input
                                type="number"
                                className="w-20 rounded border border-zinc-300 px-2 py-1"
                                value={
                                  editingPlayerValues.Defence ??
                                  String(player.Defence ?? 0)
                                }
                                onChange={(event) =>
                                  setEditingPlayerValues((prev) => ({
                                    ...prev,
                                    Defence: event.target.value,
                                  }))
                                }
                              />
                            ) : (
                              String(player.Defence ?? '-')
                            )}
                          </td>
                          <td className="px-2 py-2">
                            <div className="flex gap-2">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={saveInlinePlayer}
                                    className="rounded bg-emerald-700 px-2 py-1 text-xs text-white"
                                  >
                                    Salvar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPlayerId(null)}
                                    className="rounded bg-zinc-400 px-2 py-1 text-xs text-white"
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPlayerId(Number(player.id));
                                      setEditingPlayerValues({
                                        Name: String(player.Name ?? ''),
                                        'Reg. Pos.': String(
                                          player['Reg. Pos.'] ?? '',
                                        ),
                                        Attack: String(player.Attack ?? ''),
                                        Defence: String(player.Defence ?? ''),
                                      });
                                    }}
                                    className="rounded bg-zinc-800 px-2 py-1 text-xs text-white"
                                  >
                                    Editar Inline
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPlayerModal({
                                        open: true,
                                        mode: 'edit',
                                        data: Object.fromEntries(
                                          Object.entries(player).map(
                                            ([key, value]) => [
                                              key,
                                              String(value ?? ''),
                                            ],
                                          ),
                                        ),
                                      })
                                    }
                                    className="rounded bg-indigo-700 px-2 py-1 text-xs text-white"
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      deletePlayer(Number(player.id))
                                    }
                                    className="rounded bg-rose-700 px-2 py-1 text-xs text-white"
                                  >
                                    Excluir
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex items-center justify-between text-sm">
                <p>
                  Pagina {playersPage} de {totalPlayersPages} ({playersTotal}{' '}
                  jogadores)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fetchPlayers(Math.max(1, playersPage - 1))}
                    className="rounded border border-zinc-300 px-2 py-1"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      fetchPlayers(Math.min(totalPlayersPages, playersPage + 1))
                    }
                    className="rounded border border-zinc-300 px-2 py-1"
                  >
                    Proxima
                  </button>
                </div>
              </div>
            </div>

            <aside className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
                Tabela_1
              </h3>
              {selectedPlayer ? (
                <div className="mt-3 space-y-2 text-sm">
                  <p className="font-semibold">
                    {String(selectedPlayer.Name ?? '-')}
                  </p>
                  {TABELA1_FIELDS.map((field) => (
                    <div
                      key={field}
                      className="flex items-center justify-between border-b border-zinc-100 py-1"
                    >
                      <span className="text-zinc-600">{field}</span>
                      <span className="font-medium text-zinc-900">
                        {String(selectedPlayer[field] ?? '-')}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-zinc-500">
                  Selecione um jogador para exibir os 26 atributos.
                </p>
              )}
            </aside>
          </section>
        ) : null}

        {activeTab === 'Staff' ? (
          <section className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap gap-2">
              <input
                value={staffSearch}
                onChange={(event) => setStaffSearch(event.target.value)}
                placeholder="Buscar staff"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => fetchStaff(1)}
                className="rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white"
              >
                Buscar
              </button>
              <button
                type="button"
                onClick={() =>
                  setStaffModal({
                    open: true,
                    mode: 'create',
                    data: {
                      name: '',
                      nationality: '',
                      category: 'coaches',
                      subcategory: 'Assistente',
                    },
                  })
                }
                className="rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white"
              >
                Adicionar Staff
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-zinc-100 text-xs uppercase text-zinc-600">
                  <tr>
                    <th className="px-2 py-2">ID</th>
                    <th className="px-2 py-2">Nome</th>
                    <th className="px-2 py-2">Categoria</th>
                    <th className="px-2 py-2">Subcategoria</th>
                    <th className="px-2 py-2">Nacionalidade</th>
                    <th className="px-2 py-2">Acoes</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((member) => (
                    <tr
                      key={String(member.id)}
                      className="border-b border-zinc-200"
                    >
                      <td className="px-2 py-2">{String(member.id)}</td>
                      <td className="px-2 py-2">
                        {String(member.name ?? '-')}
                      </td>
                      <td className="px-2 py-2">
                        {String(member.category ?? '-')}
                      </td>
                      <td className="px-2 py-2">
                        {String(
                          member.subcategory ?? member.primary_role ?? '-',
                        )}
                      </td>
                      <td className="px-2 py-2">
                        {String(member.nationality ?? '-')}
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setStaffView(member)}
                            className="rounded bg-zinc-800 px-2 py-1 text-xs text-white"
                          >
                            Ver
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStaffModal({
                                open: true,
                                mode: 'edit',
                                data: Object.fromEntries(
                                  Object.entries(member).map(([key, value]) => [
                                    key,
                                    String(value ?? ''),
                                  ]),
                                ),
                              })
                            }
                            className="rounded bg-indigo-700 px-2 py-1 text-xs text-white"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteStaff(Number(member.id))}
                            className="rounded bg-rose-700 px-2 py-1 text-xs text-white"
                          >
                            Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex items-center justify-between text-sm">
              <p>
                Pagina {staffPage} de {totalStaffPages} ({staffTotal} membros)
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fetchStaff(Math.max(1, staffPage - 1))}
                  className="rounded border border-zinc-300 px-2 py-1"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() =>
                    fetchStaff(Math.min(totalStaffPages, staffPage + 1))
                  }
                  className="rounded border border-zinc-300 px-2 py-1"
                >
                  Proxima
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {activeTab === 'Busca e Análise' ? (
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold">
                SearchAndAnalyticsNew + SimplifiedSearch
              </h2>
              <p className="mt-1 text-sm text-zinc-600">
                Busca rapida e analise agregada da base completa.
              </p>

              <div className="mt-3 grid gap-3">
                <div className="rounded-lg bg-zinc-100 p-3">
                  <p className="text-sm text-zinc-600">Total de jogadores</p>
                  <p className="text-2xl font-semibold">
                    {analytics?.totalPlayers ?? '-'}
                  </p>
                </div>

                <h3 className="text-sm font-semibold">Top nacionalidades</h3>
                <div className="space-y-1">
                  {(analytics?.topNationalities ?? []).map((entry) => (
                    <div
                      key={entry.name}
                      className="flex items-center gap-2 text-sm"
                    >
                      <span className="w-28 truncate">{entry.name}</span>
                      <div className="h-2 flex-1 rounded bg-zinc-200">
                        <div
                          className="h-2 rounded bg-emerald-600"
                          style={{
                            width: `${Math.min(100, entry.count / 2)}%`,
                          }}
                        />
                      </div>
                      <span className="w-10 text-right">{entry.count}</span>
                    </div>
                  ))}
                </div>

                <h3 className="text-sm font-semibold">Top ataque</h3>
                <ul className="space-y-1 text-sm">
                  {(analytics?.topAttack ?? []).map((entry) => (
                    <li
                      key={`${entry.id}-${entry.name}`}
                      className="rounded border border-zinc-200 px-2 py-1"
                    >
                      {entry.name} - ATT {entry.attack} - {entry.nationality}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold">PlayerComparison</h2>
              <p className="mt-1 text-sm text-zinc-600">
                Compare dois jogadores com os atributos da Tabela_1.
              </p>

              <div className="mt-3 grid gap-2 md:grid-cols-2">
                <select
                  className="rounded border border-zinc-300 px-2 py-2 text-sm"
                  value={comparison.first}
                  onChange={(event) =>
                    setComparison((prev) => ({
                      ...prev,
                      first: event.target.value,
                    }))
                  }
                >
                  <option value="">Jogador A</option>
                  {players.map((player) => (
                    <option
                      key={`first-${player.id}`}
                      value={String(player.id)}
                    >
                      {String(player.Name)}
                    </option>
                  ))}
                </select>
                <select
                  className="rounded border border-zinc-300 px-2 py-2 text-sm"
                  value={comparison.second}
                  onChange={(event) =>
                    setComparison((prev) => ({
                      ...prev,
                      second: event.target.value,
                    }))
                  }
                >
                  <option value="">Jogador B</option>
                  {players.map((player) => (
                    <option
                      key={`second-${player.id}`}
                      value={String(player.id)}
                    >
                      {String(player.Name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3 max-h-[360px] overflow-auto rounded border border-zinc-200">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-zinc-100">
                    <tr>
                      <th className="px-2 py-1 text-left">Atributo</th>
                      <th className="px-2 py-1 text-left">A</th>
                      <th className="px-2 py-1 text-left">B</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonRows.map((row) => (
                      <tr key={row.field} className="border-t border-zinc-200">
                        <td className="px-2 py-1">{row.field}</td>
                        <td className="px-2 py-1">{String(row.first)}</td>
                        <td className="px-2 py-1">{String(row.second)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : null}

        {activeTab === 'Opções' ? (
          <section className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <TabButton
                active={optionTab === 'upload'}
                onClick={() => setOptionTab('upload')}
                label="Upload e Analise"
              />
              <TabButton
                active={optionTab === 'history'}
                onClick={() => setOptionTab('history')}
                label="Historico"
              />
              <TabButton
                active={optionTab === 'smart-search'}
                onClick={() => setOptionTab('smart-search')}
                label="Busca Inteligente"
              />
              <TabButton
                active={optionTab === 'assistant'}
                onClick={() => setOptionTab('assistant')}
                label="Chat com IA"
              />
              <TabButton
                active={optionTab === 'review'}
                onClick={() => setOptionTab('review')}
                label="Sistema de Revisao"
              />
              <TabButton
                active={optionTab === 'formation'}
                onClick={() => setOptionTab('formation')}
                label="Criar Formacao"
              />
              <TabButton
                active={optionTab === 'glossary'}
                onClick={() => setOptionTab('glossary')}
                label="Glossario"
              />
            </div>

            {optionTab === 'upload' ? (
              <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
                <h3 className="text-lg font-semibold">Upload e Analise</h3>
                <div className="mt-3 grid gap-2">
                  <input
                    value={uploadName}
                    onChange={(event) => setUploadName(event.target.value)}
                    placeholder="Nome do arquivo"
                    className="rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                  <textarea
                    value={uploadContent}
                    onChange={(event) => setUploadContent(event.target.value)}
                    placeholder="Cole aqui o conteudo do arquivo para analise linguistica"
                    className="min-h-40 rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={submitUpload}
                    className="w-fit rounded bg-zinc-900 px-3 py-2 text-sm text-white"
                  >
                    Processar arquivo
                  </button>
                </div>

                <div className="mt-4 space-y-2">
                  {uploadResults.map((upload) => {
                    const analysis = (upload.analysis ?? {}) as Record<
                      string,
                      unknown
                    >;
                    return (
                      <div
                        key={String(upload.id)}
                        className="rounded border border-zinc-200 p-3 text-sm"
                      >
                        <p className="font-semibold">
                          {String(upload.name ?? 'arquivo')}
                        </p>
                        <p className="text-zinc-600">
                          {String(analysis.summary ?? 'Sem resumo')}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {optionTab === 'history' ? (
              <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Historico + Exportacao JSON
                  </h3>
                  <button
                    type="button"
                    onClick={exportState}
                    className="rounded bg-emerald-700 px-3 py-2 text-sm text-white"
                  >
                    Exportar estado
                  </button>
                </div>
                <div className="mt-3 max-h-96 space-y-2 overflow-auto">
                  {history.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded border border-zinc-200 p-3 text-sm"
                    >
                      <p className="font-medium">{entry.type}</p>
                      <p className="text-zinc-500">
                        {new Date(entry.timestamp).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {optionTab === 'smart-search' ? (
              <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
                <h3 className="text-lg font-semibold">
                  Busca Inteligente (PlayerSearchManager)
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    value={smartSearch}
                    onChange={(event) => setSmartSearch(event.target.value)}
                    placeholder="Nome, nacionalidade ou posicao"
                    className="rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={runSmartSearch}
                    className="rounded bg-zinc-900 px-3 py-2 text-sm text-white"
                  >
                    Buscar
                  </button>
                </div>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {smartResults.map((player) => (
                    <div
                      key={String(player.id)}
                      className="rounded border border-zinc-200 p-3 text-sm"
                    >
                      <p className="font-semibold">{String(player.Name)}</p>
                      <p className="text-zinc-600">
                        {String(player['Reg. Pos.'])} -{' '}
                        {String(player.Nationality)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {optionTab === 'assistant' ? (
              <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
                <h3 className="text-lg font-semibold">Chat com IA</h3>
                <p className="text-sm text-zinc-600">
                  Assistente conectado aos dados de jogadores para resposta
                  contextual.
                </p>
                <div className="mt-3 space-y-2">
                  <div className="max-h-80 space-y-2 overflow-auto rounded border border-zinc-200 p-3">
                    {assistantMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`text-sm ${message.role === 'assistant' ? 'text-emerald-700' : 'text-zinc-900'}`}
                      >
                        <span className="font-semibold">
                          {message.role === 'assistant' ? 'IA:' : 'Usuario:'}
                        </span>{' '}
                        {message.content}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={assistantPrompt}
                      onChange={(event) =>
                        setAssistantPrompt(event.target.value)
                      }
                      placeholder="Pergunte sobre jogadores, posicoes ou nacionalidades"
                      className="flex-1 rounded border border-zinc-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={askAssistant}
                      className="rounded bg-zinc-900 px-3 py-2 text-sm text-white"
                    >
                      Enviar
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {optionTab === 'review' ? (
              <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
                <h3 className="text-lg font-semibold">
                  Sistema de Revisao (SeasonalReviewDashboard)
                </h3>
                <div className="mt-2 grid gap-2 md:grid-cols-3">
                  <input
                    value={reviewForm.season}
                    onChange={(event) =>
                      setReviewForm((prev) => ({
                        ...prev,
                        season: event.target.value,
                      }))
                    }
                    placeholder="Temporada"
                    className="rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    value={reviewForm.score}
                    onChange={(event) =>
                      setReviewForm((prev) => ({
                        ...prev,
                        score: event.target.value,
                      }))
                    }
                    placeholder="Score"
                    className="rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={createReview}
                    className="rounded bg-zinc-900 px-3 py-2 text-sm text-white"
                  >
                    Criar revisao
                  </button>
                </div>
                <textarea
                  value={reviewForm.notes}
                  onChange={(event) =>
                    setReviewForm((prev) => ({
                      ...prev,
                      notes: event.target.value,
                    }))
                  }
                  placeholder="Notas da revisao"
                  className="mt-2 min-h-24 w-full rounded border border-zinc-300 px-3 py-2 text-sm"
                />
                <div className="mt-3 space-y-2">
                  {reviews.map((review) => (
                    <div
                      key={String(review.id)}
                      className="rounded border border-zinc-200 p-3 text-sm"
                    >
                      <p className="font-semibold">
                        Temporada {String(review.season)} - Score{' '}
                        {String(review.score)}
                      </p>
                      <p className="text-zinc-600">
                        {String(review.notes ?? '')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {optionTab === 'formation' ? (
              <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
                <h3 className="text-lg font-semibold">
                  Criar Formacao (FormationCreator)
                </h3>
                <div className="mt-2 grid gap-2 md:grid-cols-3">
                  <input
                    value={formationForm.name}
                    onChange={(event) =>
                      setFormationForm((prev) => ({
                        ...prev,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Nome da formacao"
                    className="rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                  <input
                    value={formationForm.shape}
                    onChange={(event) =>
                      setFormationForm((prev) => ({
                        ...prev,
                        shape: event.target.value,
                      }))
                    }
                    placeholder="Esquema (ex.: 4-3-3)"
                    className="rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={createFormation}
                    className="rounded bg-zinc-900 px-3 py-2 text-sm text-white"
                  >
                    Salvar formacao
                  </button>
                </div>
                <textarea
                  value={formationForm.notes}
                  onChange={(event) =>
                    setFormationForm((prev) => ({
                      ...prev,
                      notes: event.target.value,
                    }))
                  }
                  placeholder="Notas taticas"
                  className="mt-2 min-h-24 w-full rounded border border-zinc-300 px-3 py-2 text-sm"
                />
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {formations.map((formation) => (
                    <div
                      key={String(formation.id)}
                      className="rounded border border-zinc-200 p-3 text-sm"
                    >
                      <p className="font-semibold">{String(formation.name)}</p>
                      <p className="text-zinc-600">{String(formation.shape)}</p>
                      <p>{String(formation.notes ?? '')}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {optionTab === 'glossary' ? (
              <div className="rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm">
                <h3 className="text-lg font-semibold">Glossario</h3>
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <input
                    value={glossaryForm.term}
                    onChange={(event) =>
                      setGlossaryForm((prev) => ({
                        ...prev,
                        term: event.target.value,
                      }))
                    }
                    placeholder="Termo"
                    className="rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                  <input
                    value={glossaryForm.description}
                    onChange={(event) =>
                      setGlossaryForm((prev) => ({
                        ...prev,
                        description: event.target.value,
                      }))
                    }
                    placeholder="Descricao"
                    className="rounded border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={saveGlossaryTerm}
                  className="mt-2 rounded bg-zinc-900 px-3 py-2 text-sm text-white"
                >
                  Salvar termo
                </button>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {Object.entries(glossary).map(([term, description]) => (
                    <div
                      key={term}
                      className="rounded border border-zinc-200 p-3 text-sm"
                    >
                      <p className="font-semibold">{term}</p>
                      <p className="text-zinc-600">{description}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      {playerModal.open ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white p-4">
            <h3 className="text-lg font-semibold">
              {playerModal.mode === 'create'
                ? 'Adicionar jogador'
                : 'Editar jogador'}
            </h3>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              <input
                value={playerModal.data.Name ?? ''}
                onChange={(event) =>
                  setPlayerModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, Name: event.target.value },
                  }))
                }
                placeholder="Nome"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                value={playerModal.data['Name on Shirt'] ?? ''}
                onChange={(event) =>
                  setPlayerModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, 'Name on Shirt': event.target.value },
                  }))
                }
                placeholder="Name on Shirt"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                value={playerModal.data.Nationality ?? ''}
                onChange={(event) =>
                  setPlayerModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, Nationality: event.target.value },
                  }))
                }
                placeholder="Nacionalidade"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                value={playerModal.data['Reg. Pos.'] ?? ''}
                onChange={(event) =>
                  setPlayerModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, 'Reg. Pos.': event.target.value },
                  }))
                }
                placeholder="Posicao principal"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                value={playerModal.data.Positions ?? ''}
                onChange={(event) =>
                  setPlayerModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, Positions: event.target.value },
                  }))
                }
                placeholder="Posicoes"
                className="rounded border border-zinc-300 px-3 py-2 text-sm md:col-span-2"
              />
              {PLAYER_CORE_FIELDS.map((field) => (
                <input
                  key={field}
                  type="number"
                  value={playerModal.data[field] ?? ''}
                  onChange={(event) =>
                    setPlayerModal((prev) => ({
                      ...prev,
                      data: { ...prev.data, [field]: event.target.value },
                    }))
                  }
                  placeholder={field}
                  className="rounded border border-zinc-300 px-3 py-2 text-sm"
                />
              ))}
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setPlayerModal({ open: false, mode: 'create', data: {} })
                }
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={savePlayerModal}
                className="rounded bg-zinc-900 px-3 py-2 text-sm text-white"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {staffModal.open ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-4">
            <h3 className="text-lg font-semibold">
              {staffModal.mode === 'create'
                ? 'Adicionar staff'
                : 'Editar staff'}
            </h3>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              <input
                value={staffModal.data.name ?? ''}
                onChange={(event) =>
                  setStaffModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, name: event.target.value },
                  }))
                }
                placeholder="Nome"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                value={staffModal.data.nationality ?? ''}
                onChange={(event) =>
                  setStaffModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, nationality: event.target.value },
                  }))
                }
                placeholder="Nacionalidade"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                value={staffModal.data.category ?? ''}
                onChange={(event) =>
                  setStaffModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, category: event.target.value },
                  }))
                }
                placeholder="Categoria"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                value={staffModal.data.subcategory ?? ''}
                onChange={(event) =>
                  setStaffModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, subcategory: event.target.value },
                  }))
                }
                placeholder="Subcategoria"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={staffModal.data.attacking ?? ''}
                onChange={(event) =>
                  setStaffModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, attacking: event.target.value },
                  }))
                }
                placeholder="Attacking"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={staffModal.data.defending ?? ''}
                onChange={(event) =>
                  setStaffModal((prev) => ({
                    ...prev,
                    data: { ...prev.data, defending: event.target.value },
                  }))
                }
                placeholder="Defending"
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setStaffModal({ open: false, mode: 'create', data: {} })
                }
                className="rounded border border-zinc-300 px-3 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveStaffModal}
                className="rounded bg-zinc-900 px-3 py-2 text-sm text-white"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {staffView ? (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/30 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-auto rounded-2xl bg-white p-4">
            <h3 className="text-lg font-semibold">Visualizacao de Staff</h3>
            <div className="mt-3 space-y-2 text-sm">
              {Object.entries(staffView).map(([key, value]) => (
                <div
                  key={key}
                  className="flex items-start justify-between gap-2 border-b border-zinc-100 py-1"
                >
                  <span className="text-zinc-600">{key}</span>
                  <span className="text-right text-zinc-900">
                    {Array.isArray(value)
                      ? value.join(', ')
                      : String(value ?? '-')}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStaffView(null)}
              className="mt-3 rounded bg-zinc-900 px-3 py-2 text-sm text-white"
            >
              Fechar
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
