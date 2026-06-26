import { useEffect, useState } from 'react';
import { supabase, TABLES } from '@/lib/supabase';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Trophy, TrendingUp, Users, Target } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

interface LeadRow {
  id: string;
  status: string;
  corretor_id: string | null;
  assumed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ProfileRow {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role: string;
}

interface CorretorStats {
  id: string;
  name: string;
  avatar_url: string | null;
  total: number;
  novo: number;
  em_andamento: number;
  convertido: number;
  perdido: number;
  taxaConversao: number;
}

const STATUS_MAP: Record<string, string> = {
  novo: 'Novo',
  contato_iniciado: 'Em andamento',
  qualificado: 'Em andamento',
  agendamento: 'Em andamento',
  proposta: 'Em andamento',
  fechado: 'Convertido',
  perdido: 'Perdido',
};

const PIE_COLORS = ['#6366f1', '#3b82f6', '#10b981', '#ef4444'];

export default function Ranking() {
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCorretor, setSelectedCorretor] = useState<string>('all');

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    const [leadsRes, profilesRes] = await Promise.all([
      supabase.from(TABLES.leads).select('*'),
      supabase.from(TABLES.profiles).select('id, full_name, avatar_url, role'),
    ]);
    setLeads((leadsRes.data as LeadRow[]) || []);
    setProfiles((profilesRes.data as ProfileRow[]) || []);
    setLoading(false);
  }

  // Calculate stats per corretor
  const corretorStats: CorretorStats[] = profiles
    .filter((p) => p.role === 'corretor' || p.role === 'admin' || p.role === 'owner')
    .map((p) => {
      const corretorLeads = leads.filter((l) => l.corretor_id === p.id);
      const novo = corretorLeads.filter((l) => l.status === 'novo').length;
      const em_andamento = corretorLeads.filter((l) =>
        ['contato_iniciado', 'qualificado', 'agendamento', 'proposta'].includes(l.status)
      ).length;
      const convertido = corretorLeads.filter((l) => l.status === 'fechado').length;
      const perdido = corretorLeads.filter((l) => l.status === 'perdido').length;
      const total = corretorLeads.length;
      const taxaConversao = total > 0 ? Math.round((convertido / total) * 100) : 0;

      return {
        id: p.id,
        name: p.full_name,
        avatar_url: p.avatar_url,
        total,
        novo,
        em_andamento,
        convertido,
        perdido,
        taxaConversao,
      };
    })
    .sort((a, b) => b.convertido - a.convertido);

  // Individual chart data (leads over time for selected corretor)
  function getWeeklyData(corretorId: string) {
    const corretorLeads = leads.filter((l) => l.corretor_id === corretorId && l.assumed_at);
    const now = new Date();
    const weeks: { label: string; count: number }[] = [];

    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() - i * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);

      const count = corretorLeads.filter((l) => {
        const d = new Date(l.assumed_at!);
        return d >= weekStart && d < weekEnd;
      }).length;

      weeks.push({
        label: `Sem ${4 - i}`,
        count,
      });
    }
    return weeks;
  }

  function getPieData(corretorId: string) {
    const stats = corretorStats.find((c) => c.id === corretorId);
    if (!stats) return [];
    return [
      { name: 'Novo', value: stats.novo },
      { name: 'Em andamento', value: stats.em_andamento },
      { name: 'Convertido', value: stats.convertido },
      { name: 'Perdido', value: stats.perdido },
    ].filter((d) => d.value > 0);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  const selectedStats = selectedCorretor !== 'all'
    ? corretorStats.find((c) => c.id === selectedCorretor)
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Ranking de Corretores</h1>
        <p className="text-slate-400 mt-1">Performance e métricas da equipe</p>
      </div>

      {/* Ranking Table */}
      <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
        <div className="flex items-center gap-3 mb-6">
          <Trophy className="w-5 h-5 text-amber-400" />
          <h3 className="text-lg font-semibold text-white">Classificação Geral</h3>
        </div>
        {corretorStats.length === 0 ? (
          <p className="text-slate-400 text-sm">Nenhum corretor com leads atribuídos.</p>
        ) : (
          <div className="space-y-3">
            {corretorStats.map((c, i) => (
              <div
                key={c.id}
                className="flex items-center gap-4 p-4 rounded-xl bg-white/5 hover:bg-white/[0.08] transition-colors"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                    i === 0
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : i === 1
                      ? 'bg-slate-400/20 text-slate-300 border border-slate-400/30'
                      : i === 2
                      ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30'
                      : 'bg-white/10 text-slate-400 border border-white/10'
                  }`}
                >
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-medium truncate">{c.name}</p>
                  <div className="flex gap-2 mt-1 flex-wrap">
                    <Badge className="bg-indigo-500/10 text-indigo-300 border-indigo-500/20 text-xs">
                      {c.total} leads
                    </Badge>
                    <Badge className="bg-emerald-500/10 text-emerald-300 border-emerald-500/20 text-xs">
                      {c.convertido} vendas
                    </Badge>
                    <Badge className="bg-purple-500/10 text-purple-300 border-purple-500/20 text-xs">
                      {c.taxaConversao}% conversão
                    </Badge>
                  </div>
                </div>
                <div className="text-right hidden sm:block">
                  <div className="flex gap-3 text-xs">
                    <span className="text-blue-400">{c.em_andamento} em andamento</span>
                    <span className="text-red-400">{c.perdido} perdidos</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Individual Performance */}
      <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <TrendingUp className="w-5 h-5 text-indigo-400" />
            <h3 className="text-lg font-semibold text-white">Performance Individual</h3>
          </div>
          <Select value={selectedCorretor} onValueChange={setSelectedCorretor}>
            <SelectTrigger className="w-[200px] bg-white/5 border-white/10 text-white">
              <SelectValue placeholder="Selecionar corretor" />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-white/10">
              <SelectItem value="all" className="text-white">
                Selecionar corretor
              </SelectItem>
              {corretorStats.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-white">
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedCorretor === 'all' ? (
          <p className="text-slate-400 text-sm text-center py-8">
            Selecione um corretor para ver seus gráficos de performance.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Stats cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-white/5">
                <Users className="w-5 h-5 text-indigo-400 mb-2" />
                <p className="text-2xl font-bold text-white">{selectedStats?.total || 0}</p>
                <p className="text-xs text-slate-400">Leads Assumidos</p>
              </div>
              <div className="p-4 rounded-xl bg-white/5">
                <Target className="w-5 h-5 text-emerald-400 mb-2" />
                <p className="text-2xl font-bold text-white">{selectedStats?.convertido || 0}</p>
                <p className="text-xs text-slate-400">Convertidos</p>
              </div>
              <div className="p-4 rounded-xl bg-white/5">
                <TrendingUp className="w-5 h-5 text-purple-400 mb-2" />
                <p className="text-2xl font-bold text-white">{selectedStats?.taxaConversao || 0}%</p>
                <p className="text-xs text-slate-400">Taxa Conversão</p>
              </div>
              <div className="p-4 rounded-xl bg-white/5">
                <Trophy className="w-5 h-5 text-amber-400 mb-2" />
                <p className="text-2xl font-bold text-white">{selectedStats?.em_andamento || 0}</p>
                <p className="text-xs text-slate-400">Em Andamento</p>
              </div>
            </div>

            {/* Pie chart */}
            <div>
              <p className="text-sm text-slate-400 mb-3">Distribuição por Status</p>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={getPieData(selectedCorretor)}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {getPieData(selectedCorretor).map((_, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '8px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Weekly chart */}
            <div className="lg:col-span-2">
              <p className="text-sm text-slate-400 mb-3">Leads Assumidos por Semana</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={getWeeklyData(selectedCorretor)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '8px',
                    }}
                    labelStyle={{ color: '#f8fafc' }}
                  />
                  <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} name="Leads" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}