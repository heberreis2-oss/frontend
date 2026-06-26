import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, TABLES } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, UserCheck, Eye, MessageCircle } from 'lucide-react';

interface Lead {
  id: string;
  nome: string;
  telefone: string;
  email: string;
  origem: string;
  canal: string;
  status: string;
  corretor_id: string | null;
  resumo: string | null;
  created_at: string;
}

interface Profile {
  id: string;
  full_name: string;
}

const STATUS_LABELS: Record<string, string> = {
  novo: 'Novo',
  contato_iniciado: 'Contato Iniciado',
  qualificado: 'Qualificado',
  agendamento: 'Agendamento',
  proposta: 'Proposta',
  fechado: 'Fechado',
  perdido: 'Perdido',
};

const STATUS_COLORS: Record<string, string> = {
  novo: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',
  contato_iniciado: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
  qualificado: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20',
  agendamento: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  proposta: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
  fechado: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  perdido: 'bg-red-500/10 text-red-300 border-red-500/20',
};

export default function Leads() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterOrigem, setFilterOrigem] = useState('all');

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    const [leadsRes, profilesRes] = await Promise.all([
      supabase.from(TABLES.leads).select('*').order('created_at', { ascending: false }),
      supabase.from(TABLES.profiles).select('id, full_name'),
    ]);
    setLeads((leadsRes.data as Lead[]) || []);
    setProfiles((profilesRes.data as Profile[]) || []);
    setLoading(false);
  }

  async function handleAssumirLead(lead: Lead) {
    if (!user) return;

    await supabase
      .from(TABLES.leads)
      .update({
        corretor_id: user.id,
        assumed_at: new Date().toISOString(),
        status: 'contato_iniciado',
        updated_at: new Date().toISOString(),
      })
      .eq('id', lead.id);

    await supabase.from(TABLES.lead_history).insert({
      lead_id: lead.id,
      user_id: user.id,
      action: 'assumir_lead',
      description: 'Lead assumido pelo corretor',
      old_status: lead.status,
      new_status: 'contato_iniciado',
    });

    fetchData();
  }

  function getCorretorName(id: string | null) {
    if (!id) return null;
    return profiles.find((p) => p.id === id)?.full_name || 'Desconhecido';
  }

  // Filters
  const origens = [...new Set(leads.map((l) => l.origem).filter(Boolean))];
  const filtered = leads.filter((l) => {
    const matchSearch =
      !search ||
      l.nome.toLowerCase().includes(search.toLowerCase()) ||
      l.email?.toLowerCase().includes(search.toLowerCase()) ||
      l.telefone?.includes(search);
    const matchStatus = filterStatus === 'all' || l.status === filterStatus;
    const matchOrigem = filterOrigem === 'all' || l.origem === filterOrigem;
    return matchSearch && matchStatus && matchOrigem;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Leads</h1>
        <p className="text-slate-400 mt-1">Gerencie todos os leads do sistema</p>
      </div>

      {/* Filters */}
      <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Buscar por nome, email ou telefone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-slate-500"
            />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-[180px] bg-white/5 border-white/10 text-white">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-white/10">
              <SelectItem value="all" className="text-white">Todos os status</SelectItem>
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key} className="text-white">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterOrigem} onValueChange={setFilterOrigem}>
            <SelectTrigger className="w-full sm:w-[180px] bg-white/5 border-white/10 text-white">
              <SelectValue placeholder="Origem" />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-white/10">
              <SelectItem value="all" className="text-white">Todas as origens</SelectItem>
              {origens.map((o) => (
                <SelectItem key={o} value={o} className="text-white">
                  {o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Leads table */}
      <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left p-4 text-sm font-medium text-slate-400">Nome</th>
                <th className="text-left p-4 text-sm font-medium text-slate-400 hidden md:table-cell">Contato</th>
                <th className="text-left p-4 text-sm font-medium text-slate-400 hidden lg:table-cell">Origem</th>
                <th className="text-left p-4 text-sm font-medium text-slate-400">Status</th>
                <th className="text-left p-4 text-sm font-medium text-slate-400 hidden md:table-cell">Corretor</th>
                <th className="text-right p-4 text-sm font-medium text-slate-400">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((lead) => (
                <tr key={lead.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  <td className="p-4">
                    <p className="text-sm font-medium text-white">{lead.nome}</p>
                    {lead.resumo && (
                      <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[200px]">{lead.resumo}</p>
                    )}
                  </td>
                  <td className="p-4 hidden md:table-cell">
                    <p className="text-sm text-slate-300">{lead.telefone}</p>
                    <p className="text-xs text-slate-500">{lead.email}</p>
                  </td>
                  <td className="p-4 hidden lg:table-cell">
                    <span className="text-sm text-slate-300">{lead.origem || '-'}</span>
                  </td>
                  <td className="p-4">
                    <Badge className={STATUS_COLORS[lead.status] || 'bg-white/10 text-white'}>
                      {STATUS_LABELS[lead.status] || lead.status}
                    </Badge>
                  </td>
                  <td className="p-4 hidden md:table-cell">
                    {lead.corretor_id ? (
                      <span className="text-sm text-emerald-400">
                        {getCorretorName(lead.corretor_id)}
                      </span>
                    ) : (
                      <span className="text-sm text-slate-500">Não atribuído</span>
                    )}
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {!lead.corretor_id && (
                        <Button
                          size="sm"
                          onClick={() => handleAssumirLead(lead)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                        >
                          <UserCheck className="w-3 h-3 mr-1" />
                          Assumir
                        </Button>
                      )}
                      {lead.telefone && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const phone = lead.telefone.replace(/\D/g, '');
                            const fullPhone = phone.startsWith('55') ? phone : `55${phone}`;
                            const message = encodeURIComponent(
                              `Olá ${lead.nome}, estou entrando em contato sobre seu interesse em imóveis. Sou corretor da Imóveis Shop e gostaria de ajudá-lo.`
                            );
                            window.open(`https://wa.me/${fullPhone}?text=${message}`, '_blank');
                          }}
                          className="text-green-400 hover:text-green-300 hover:bg-green-500/10"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        className="text-slate-400 hover:text-white"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    Nenhum lead encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}