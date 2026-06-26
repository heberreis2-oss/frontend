import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase, TABLES } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Clock,
  MessageSquare,
  Send,
  UserCheck,
  MessageCircle,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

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
  observacoes: string | null;
  assumed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface HistoryEntry {
  id: string;
  lead_id: string;
  user_id: string;
  action: string;
  description: string;
  old_status: string | null;
  new_status: string | null;
  created_at: string;
}

interface ProfileRow {
  id: string;
  full_name: string;
}

const STATUS_OPTIONS = [
  { value: 'novo', label: 'Novo Lead' },
  { value: 'contato_iniciado', label: 'Contato Iniciado' },
  { value: 'qualificado', label: 'Qualificado' },
  { value: 'agendamento', label: 'Agendamento' },
  { value: 'proposta', label: 'Proposta' },
  { value: 'fechado', label: 'Fechado' },
  { value: 'perdido', label: 'Perdido' },
];

const ACTION_LABELS: Record<string, string> = {
  assumir_lead: '🤝 Lead Assumido',
  status_change: '🔄 Status Alterado',
  observation: '📝 Observação',
  whatsapp_contact: '💬 WhatsApp Enviado',
};

export default function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [lead, setLead] = useState<Lead | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [newObs, setNewObs] = useState('');
  const [saving, setSaving] = useState(false);
  const [assuming, setAssuming] = useState(false);

  useEffect(() => {
    if (id) fetchLead();
  }, [id]);

  async function fetchLead() {
    const [leadRes, historyRes, profilesRes] = await Promise.all([
      supabase.from(TABLES.leads).select('*').eq('id', id).single(),
      supabase
        .from(TABLES.lead_history)
        .select('*')
        .eq('lead_id', id)
        .order('created_at', { ascending: false }),
      supabase.from(TABLES.profiles).select('id, full_name'),
    ]);
    setLead(leadRes.data as Lead | null);
    setHistory((historyRes.data as HistoryEntry[]) || []);
    setProfiles((profilesRes.data as ProfileRow[]) || []);
    setLoading(false);
  }

  function getProfileName(userId: string) {
    return profiles.find((p) => p.id === userId)?.full_name || 'Usuário';
  }

  async function handleAssumirLead() {
    if (!lead || !user) return;

    // Validação: lead já foi assumido
    if (lead.corretor_id) {
      toast.error('Este lead já foi assumido por outro corretor.');
      return;
    }

    setAssuming(true);
    const now = new Date().toISOString();

    await supabase
      .from(TABLES.leads)
      .update({
        corretor_id: user.id,
        assumed_at: now,
        status: lead.status === 'novo' ? 'contato_iniciado' : lead.status,
        updated_at: now,
      })
      .eq('id', lead.id);

    await supabase.from(TABLES.lead_history).insert({
      lead_id: lead.id,
      user_id: user.id,
      action: 'assumir_lead',
      description: `Lead assumido pelo corretor em ${format(new Date(now), "dd/MM/yyyy 'às' HH:mm")}`,
      old_status: lead.status,
      new_status: lead.status === 'novo' ? 'contato_iniciado' : lead.status,
    });

    toast.success('Lead assumido com sucesso!');
    setAssuming(false);
    fetchLead();
  }

  function handleWhatsApp() {
    if (!lead || !lead.telefone) {
      toast.error('Lead não possui telefone cadastrado.');
      return;
    }

    // Clean phone number
    const phone = lead.telefone.replace(/\D/g, '');
    const fullPhone = phone.startsWith('55') ? phone : `55${phone}`;

    const message = encodeURIComponent(
      `Olá ${lead.nome}, estou entrando em contato sobre seu interesse em imóveis. Sou corretor da Imóveis Shop e gostaria de ajudá-lo a encontrar o imóvel ideal. Como posso ajudar?`
    );

    const url = `https://wa.me/${fullPhone}?text=${message}`;
    window.open(url, '_blank');

    // Log the WhatsApp action
    if (user) {
      supabase.from(TABLES.lead_history).insert({
        lead_id: lead.id,
        user_id: user.id,
        action: 'whatsapp_contact',
        description: `Contato via WhatsApp iniciado`,
        old_status: lead.status,
        new_status: lead.status,
      }).then(() => fetchLead());
    }
  }

  async function handleStatusChange(newStatus: string) {
    if (!lead || !user) return;
    const oldStatus = lead.status;
    if (oldStatus === newStatus) return;

    await supabase
      .from(TABLES.leads)
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', lead.id);

    await supabase.from(TABLES.lead_history).insert({
      lead_id: lead.id,
      user_id: user.id,
      action: 'status_change',
      description: `Status alterado de "${oldStatus}" para "${newStatus}"`,
      old_status: oldStatus,
      new_status: newStatus,
    });

    toast.success('Status atualizado!');
    fetchLead();
  }

  async function handleAddObservation() {
    if (!lead || !user || !newObs.trim()) return;
    setSaving(true);

    const updatedObs = lead.observacoes
      ? `${lead.observacoes}\n\n[${format(new Date(), 'dd/MM/yyyy HH:mm')}] ${newObs}`
      : `[${format(new Date(), 'dd/MM/yyyy HH:mm')}] ${newObs}`;

    await supabase
      .from(TABLES.leads)
      .update({ observacoes: updatedObs, updated_at: new Date().toISOString() })
      .eq('id', lead.id);

    await supabase.from(TABLES.lead_history).insert({
      lead_id: lead.id,
      user_id: user.id,
      action: 'observation',
      description: newObs,
      old_status: lead.status,
      new_status: lead.status,
    });

    setNewObs('');
    setSaving(false);
    fetchLead();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-400">Lead não encontrado.</p>
        <Button variant="ghost" onClick={() => navigate('/leads')} className="mt-4 text-indigo-400">
          Voltar para Leads
        </Button>
      </div>
    );
  }

  const isMyLead = lead.corretor_id === user?.id;
  const isAssigned = !!lead.corretor_id;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/leads')}
          className="text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">{lead.nome}</h1>
          <p className="text-slate-400 text-sm">
            Criado em {format(new Date(lead.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
        {/* Action buttons */}
        <div className="flex gap-2">
          {!isAssigned && (
            <Button
              onClick={handleAssumirLead}
              disabled={assuming}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <UserCheck className="w-4 h-4 mr-2" />
              {assuming ? 'Assumindo...' : 'Assumir Lead'}
            </Button>
          )}
          {isMyLead && lead.telefone && (
            <Button
              onClick={handleWhatsApp}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <MessageCircle className="w-4 h-4 mr-2" />
              Chamar no WhatsApp
            </Button>
          )}
        </div>
      </div>

      {/* Assigned info */}
      {isAssigned && (
        <Card className="bg-emerald-500/10 border-emerald-500/20 p-4">
          <div className="flex items-center gap-3">
            <UserCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <p className="text-sm text-emerald-300 font-medium">
                Lead assumido por {getProfileName(lead.corretor_id!)}
              </p>
              {lead.assumed_at && (
                <p className="text-xs text-emerald-400/70">
                  em {format(new Date(lead.assumed_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                </p>
              )}
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lead info */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Informações do Lead</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                <Phone className="w-4 h-4 text-indigo-400" />
                <div>
                  <p className="text-xs text-slate-400">Telefone</p>
                  <p className="text-sm text-white">{lead.telefone || '-'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                <Mail className="w-4 h-4 text-indigo-400" />
                <div>
                  <p className="text-xs text-slate-400">Email</p>
                  <p className="text-sm text-white">{lead.email || '-'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                <MapPin className="w-4 h-4 text-indigo-400" />
                <div>
                  <p className="text-xs text-slate-400">Origem</p>
                  <p className="text-sm text-white">{lead.origem || '-'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                <MessageSquare className="w-4 h-4 text-indigo-400" />
                <div>
                  <p className="text-xs text-slate-400">Canal</p>
                  <p className="text-sm text-white">{lead.canal || '-'}</p>
                </div>
              </div>
            </div>
            {lead.resumo && (
              <div className="mt-4 p-3 rounded-xl bg-white/5">
                <p className="text-xs text-slate-400 mb-1">Resumo</p>
                <p className="text-sm text-white">{lead.resumo}</p>
              </div>
            )}
          </Card>

          {/* Observations */}
          <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
            <h3 className="text-lg font-semibold text-white mb-4">Observações</h3>
            {lead.observacoes ? (
              <div className="p-4 rounded-xl bg-white/5 mb-4 whitespace-pre-wrap text-sm text-slate-300">
                {lead.observacoes}
              </div>
            ) : (
              <p className="text-slate-500 text-sm mb-4">Nenhuma observação registrada.</p>
            )}
            <div className="flex gap-2">
              <Textarea
                placeholder="Adicionar observação..."
                value={newObs}
                onChange={(e) => setNewObs(e.target.value)}
                className="bg-white/5 border-white/10 text-white placeholder:text-slate-500 resize-none"
                rows={2}
              />
              <Button
                onClick={handleAddObservation}
                disabled={!newObs.trim() || saving}
                className="bg-indigo-600 hover:bg-indigo-700 text-white self-end"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              <p className="text-xs text-slate-500 w-full mb-1">Tags rápidas:</p>
              {['Interessado', 'Sem Interesse', 'Retorno Futuro', 'Aguardando Documentos'].map((tag) => (
                <button
                  key={tag}
                  onClick={() => setNewObs(tag)}
                  className="px-3 py-1.5 text-xs rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:bg-indigo-500/20 hover:text-indigo-300 hover:border-indigo-500/30 transition-colors"
                >
                  {tag}
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Status */}
          <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
            <h3 className="text-sm font-semibold text-white mb-3">Status</h3>
            <Select value={lead.status} onValueChange={handleStatusChange}>
              <SelectTrigger className="bg-white/5 border-white/10 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1e293b] border-white/10">
                {STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-white">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Card>

          {/* WhatsApp button in sidebar too */}
          {isMyLead && lead.telefone && (
            <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
              <h3 className="text-sm font-semibold text-white mb-3">Ações Rápidas</h3>
              <Button
                onClick={handleWhatsApp}
                className="w-full bg-green-600 hover:bg-green-700 text-white"
              >
                <MessageCircle className="w-4 h-4 mr-2" />
                WhatsApp
              </Button>
            </Card>
          )}

          {/* Timeline / Activity Log */}
          <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
            <h3 className="text-sm font-semibold text-white mb-4">Log de Atividades</h3>
            {history.length === 0 ? (
              <p className="text-slate-500 text-xs">Nenhum registro.</p>
            ) : (
              <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
                {history.map((entry) => (
                  <div key={entry.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-2.5 h-2.5 rounded-full mt-1.5 ${
                          entry.action === 'assumir_lead'
                            ? 'bg-emerald-500'
                            : entry.action === 'whatsapp_contact'
                            ? 'bg-green-500'
                            : entry.action === 'status_change'
                            ? 'bg-blue-500'
                            : 'bg-indigo-500'
                        }`}
                      />
                      <div className="w-px flex-1 bg-white/10" />
                    </div>
                    <div className="pb-4">
                      <p className="text-xs font-medium text-slate-200">
                        {ACTION_LABELS[entry.action] || entry.action}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">{entry.description}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {getProfileName(entry.user_id)} •{' '}
                        {format(new Date(entry.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}