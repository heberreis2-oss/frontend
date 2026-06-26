import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';
import { supabase, TABLES } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Phone, Mail, Clock, MessageCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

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

const COLUMNS = [
  { id: 'novo', label: 'Novo Lead', color: 'bg-indigo-500' },
  { id: 'contato_iniciado', label: 'Contato Iniciado', color: 'bg-blue-500' },
  { id: 'qualificado', label: 'Qualificado', color: 'bg-cyan-500' },
  { id: 'agendamento', label: 'Agendamento', color: 'bg-amber-500' },
  { id: 'proposta', label: 'Proposta', color: 'bg-purple-500' },
  { id: 'fechado', label: 'Fechado', color: 'bg-emerald-500' },
  { id: 'perdido', label: 'Perdido', color: 'bg-red-500' },
];

export default function Pipeline() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeads = useCallback(async () => {
    const { data } = await supabase
      .from(TABLES.leads)
      .select('*')
      .order('created_at', { ascending: false });
    setLeads((data as Lead[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchLeads();

    // Realtime subscription
    const channel = supabase
      .channel('pipeline-leads')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: TABLES.leads },
        () => {
          fetchLeads();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchLeads]);

  async function handleDragEnd(result: DropResult) {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStatus = destination.droppableId;
    const lead = leads.find((l) => l.id === draggableId);
    if (!lead || lead.status === newStatus) return;

    const oldStatus = lead.status;

    // Optimistic update
    setLeads((prev) =>
      prev.map((l) => (l.id === draggableId ? { ...l, status: newStatus } : l))
    );

    // Update in DB
    await supabase
      .from(TABLES.leads)
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', draggableId);

    // Create history entry
    if (user) {
      await supabase.from(TABLES.lead_history).insert({
        lead_id: draggableId,
        user_id: user.id,
        action: 'status_change',
        description: `Status alterado de "${oldStatus}" para "${newStatus}"`,
        old_status: oldStatus,
        new_status: newStatus,
      });
    }
  }

  function handleWhatsApp(lead: Lead, e: React.MouseEvent) {
    e.stopPropagation();
    if (!lead.telefone) return;
    const phone = lead.telefone.replace(/\D/g, '');
    const fullPhone = phone.startsWith('55') ? phone : `55${phone}`;
    const message = encodeURIComponent(
      `Olá ${lead.nome}, estou entrando em contato sobre seu interesse em imóveis. Sou corretor da Imóveis Shop e gostaria de ajudá-lo a encontrar o imóvel ideal.`
    );
    window.open(`https://wa.me/${fullPhone}?text=${message}`, '_blank');
  }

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
        <h1 className="text-2xl font-bold text-white">Pipeline</h1>
        <p className="text-slate-400 mt-1">Arraste os cards para alterar o status dos leads</p>
      </div>

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-3 md:gap-2 overflow-x-auto md:overflow-x-visible pb-4">
          {COLUMNS.map((col) => {
            const colLeads = leads.filter((l) => l.status === col.id);
            return (
              <div key={col.id} className="min-w-0">
                <div className="flex items-center gap-2 mb-3 px-1">
                  <div className={`w-3 h-3 rounded-full ${col.color} flex-shrink-0`} />
                  <h3 className="text-xs font-semibold text-white truncate">{col.label}</h3>
                  <Badge variant="secondary" className="bg-white/10 text-slate-300 text-xs flex-shrink-0">
                    {colLeads.length}
                  </Badge>
                </div>

                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`space-y-2 min-h-[200px] p-2 rounded-xl transition-colors ${
                        snapshot.isDraggingOver ? 'bg-indigo-500/10' : 'bg-white/[0.02]'
                      }`}
                    >
                      {colLeads.map((lead, index) => (
                        <Draggable key={lead.id} draggableId={lead.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`transition-shadow ${snapshot.isDragging ? 'shadow-xl' : ''}`}
                            >
                              <Card className="bg-[#1e293b]/80 backdrop-blur-sm border-white/10 p-3 hover:border-indigo-500/30 transition-colors cursor-grab active:cursor-grabbing">
                                <div className="flex items-start justify-between gap-1">
                                  <h4
                                    className="text-xs font-semibold text-white mb-1 truncate cursor-pointer hover:text-indigo-300 transition-colors"
                                    onClick={() => navigate(`/leads/${lead.id}`)}
                                  >
                                    {lead.nome}
                                  </h4>
                                  {lead.telefone && (
                                    <button
                                      onClick={(e) => handleWhatsApp(lead, e)}
                                      className="flex-shrink-0 p-1 rounded-md hover:bg-green-500/20 transition-colors"
                                      title="WhatsApp"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5 text-green-400" />
                                    </button>
                                  )}
                                </div>
                                {lead.resumo && (
                                  <p className="text-[10px] text-slate-400 mb-2 line-clamp-2">
                                    {lead.resumo}
                                  </p>
                                )}
                                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                                  {lead.telefone && (
                                    <span className="flex items-center gap-0.5">
                                      <Phone className="w-2.5 h-2.5" />
                                    </span>
                                  )}
                                  {lead.email && (
                                    <span className="flex items-center gap-0.5">
                                      <Mail className="w-2.5 h-2.5" />
                                    </span>
                                  )}
                                  <span className="flex items-center gap-0.5 ml-auto">
                                    <Clock className="w-2.5 h-2.5" />
                                    {formatDistanceToNow(new Date(lead.created_at), {
                                      addSuffix: true,
                                      locale: ptBR,
                                    })}
                                  </span>
                                </div>
                                {lead.origem && (
                                  <Badge className="mt-1.5 bg-indigo-500/10 text-indigo-300 border-indigo-500/20 text-[10px]">
                                    {lead.origem}
                                  </Badge>
                                )}
                              </Card>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
}