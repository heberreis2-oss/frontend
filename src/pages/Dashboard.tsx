import { useEffect, useState } from 'react';
import { supabase, TABLES } from '@/lib/supabase';
import { Card } from '@/components/ui/card';
import {
  UserPlus,
  MessageSquare,
  Calendar,
  Trophy,
  TrendingUp,
  Clock,
} from 'lucide-react';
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
} from 'recharts';

interface LeadRow {
  id: string;
  status: string;
  origem: string;
  created_at: string;
  corretor_id: string | null;
  assumed_at: string | null;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

export default function Dashboard() {
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    const [leadsRes, profilesRes] = await Promise.all([
      supabase.from(TABLES.leads).select('id, status, origem, created_at, corretor_id, assumed_at'),
      supabase.from(TABLES.profiles).select('id, full_name'),
    ]);
    setLeads((leadsRes.data as LeadRow[]) || []);
    setProfiles((profilesRes.data as ProfileRow[]) || []);
    setLoading(false);
  }

  // Metrics
  const novos = leads.filter((l) => l.status === 'novo').length;
  const emAtendimento = leads.filter((l) =>
    ['contato_iniciado', 'qualificado', 'agendamento', 'proposta'].includes(l.status)
  ).length;
  const agendados = leads.filter((l) => l.status === 'agendamento').length;
  const fechados = leads.filter((l) => l.status === 'fechado').length;
  const taxaConversao = leads.length > 0 ? ((fechados / leads.length) * 100).toFixed(1) : '0';

  // Tempo médio de resposta
  const respondidos = leads.filter((l) => l.assumed_at && l.created_at);
  const tempoMedio = respondidos.length > 0
    ? Math.round(
        respondidos.reduce((acc, l) => {
          const diff = new Date(l.assumed_at!).getTime() - new Date(l.created_at).getTime();
          return acc + diff;
        }, 0) / respondidos.length / 60000
      )
    : 0;

  // Charts data
  const origemMap: Record<string, number> = {};
  leads.forEach((l) => {
    const key = l.origem || 'Outros';
    origemMap[key] = (origemMap[key] || 0) + 1;
  });
  const origemData = Object.entries(origemMap).map(([name, value]) => ({ name, value }));

  // Leads over time (last 7 days)
  const now = new Date();
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split('T')[0];
  });
  const timeData = last7.map((date) => ({
    date: date.slice(5),
    leads: leads.filter((l) => l.created_at.startsWith(date)).length,
  }));

  // Ranking
  const corretorLeads: Record<string, number> = {};
  leads
    .filter((l) => l.status === 'fechado' && l.corretor_id)
    .forEach((l) => {
      corretorLeads[l.corretor_id!] = (corretorLeads[l.corretor_id!] || 0) + 1;
    });
  const ranking = Object.entries(corretorLeads)
    .map(([id, count]) => ({
      name: profiles.find((p) => p.id === id)?.full_name || 'Desconhecido',
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const metrics = [
    { label: 'Leads Novos', value: novos, icon: UserPlus, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
    { label: 'Em Atendimento', value: emAtendimento, icon: MessageSquare, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Visitas Agendadas', value: agendados, icon: Calendar, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { label: 'Vendas Fechadas', value: fechados, icon: Trophy, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Taxa de Conversão', value: `${taxaConversao}%`, icon: TrendingUp, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Tempo Médio Resposta', value: `${tempoMedio}min`, icon: Clock, color: 'text-rose-400', bg: 'bg-rose-500/10' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-slate-400 mt-1">Visão geral do seu CRM imobiliário</p>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((m) => (
          <Card
            key={m.label}
            className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-5"
          >
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl ${m.bg} flex items-center justify-center`}>
                <m.icon className={`w-6 h-6 ${m.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{m.value}</p>
                <p className="text-sm text-slate-400">{m.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Leads por Origem</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={origemData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                labelStyle={{ color: '#f8fafc' }}
              />
              <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Leads nos Últimos 7 Dias</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={timeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                labelStyle={{ color: '#f8fafc' }}
              />
              <Line type="monotone" dataKey="leads" stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1' }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Ranking */}
      <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Ranking de Corretores</h3>
        {ranking.length === 0 ? (
          <p className="text-slate-400 text-sm">Nenhuma venda registrada ainda.</p>
        ) : (
          <div className="space-y-3">
            {ranking.map((r, i) => (
              <div key={r.name} className="flex items-center gap-4 p-3 rounded-xl bg-white/5">
                <span className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-300 font-bold text-sm">
                  {i + 1}
                </span>
                <span className="flex-1 text-white font-medium">{r.name}</span>
                <span className="text-emerald-400 font-semibold">{r.count} vendas</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}