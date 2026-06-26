import { useEffect, useState } from 'react';
import { supabase, TABLES } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { UserCheck, UserX, Shield, Crown, Users } from 'lucide-react';

interface TeamMember {
  id: string;
  full_name: string;
  role: string;
  is_approved: boolean;
  is_online: boolean;
  created_at: string;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Proprietário (Admin + Gerente + Corretor)',
  admin: 'Administrador',
  gerente: 'Gerente',
  corretor: 'Corretor',
};

const ROLE_COLORS: Record<string, string> = {
  owner: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  admin: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  gerente: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  corretor: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
};

export default function Team() {
  const { profile } = useAuth();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  const isOwnerOrAdmin = profile?.role === 'owner' || profile?.role === 'admin';
  const [hasOwner, setHasOwner] = useState(false);

  useEffect(() => {
    fetchMembers();
  }, []);

  async function fetchMembers() {
    const { data } = await supabase
      .from(TABLES.profiles)
      .select('*')
      .order('created_at', { ascending: false });
    const membersList = (data as TeamMember[]) || [];
    setMembers(membersList);
    setHasOwner(membersList.some((m) => m.role === 'owner'));
    setLoading(false);
  }

  async function handleApprove(id: string) {
    const { error } = await supabase
      .from(TABLES.profiles)
      .update({ is_approved: true, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      console.error('Erro ao aprovar:', error);
      alert('Erro ao aprovar corretor. Verifique suas permissões.');
      return;
    }
    fetchMembers();
  }

  async function handleReject(id: string) {
    const { error } = await supabase
      .from(TABLES.profiles)
      .update({ is_approved: false, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      console.error('Erro ao rejeitar:', error);
      alert('Erro ao rejeitar corretor. Verifique suas permissões.');
      return;
    }
    fetchMembers();
  }

  async function handleRoleChange(id: string, newRole: string) {
    const { error } = await supabase
      .from(TABLES.profiles)
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      console.error('Erro ao alterar role:', error);
      alert('Erro ao alterar cargo. Verifique suas permissões.');
      return;
    }
    fetchMembers();
  }

  async function handleRemove(id: string) {
    const { error } = await supabase.from(TABLES.profiles).delete().eq('id', id);
    if (error) {
      console.error('Erro ao remover:', error);
      alert('Erro ao remover membro. Verifique suas permissões.');
      return;
    }
    fetchMembers();
  }

  async function promoteToOwner() {
    if (!profile) return;
    // Verifica se já existe um owner no sistema - só pode ter 1
    const { data: existingOwners } = await supabase
      .from(TABLES.profiles)
      .select('id')
      .eq('role', 'owner');
    
    if (existingOwners && existingOwners.length > 0) {
      alert('Já existe um Proprietário no sistema. Apenas um proprietário é permitido.');
      return;
    }
    
    await supabase
      .from(TABLES.profiles)
      .update({ role: 'owner', updated_at: new Date().toISOString() })
      .eq('id', profile.id);
    window.location.reload();
  }

  if (!isOwnerOrAdmin) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Shield className="w-12 h-12 text-slate-500 mx-auto mb-3" />
          <p className="text-slate-400">Acesso restrito a administradores.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  const pending = members.filter((m) => m.is_approved !== true);
  const approved = members.filter((m) => m.is_approved === true);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Equipe</h1>
          <p className="text-slate-400 mt-1">Gerencie os membros da sua equipe</p>
        </div>
        {profile?.role === 'admin' && !hasOwner && (
          <Button
            onClick={promoteToOwner}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Crown className="w-4 h-4 mr-2" />
            Tornar-me Proprietário
          </Button>
        )}
      </div>

      {/* Owner card */}
      {profile?.role === 'owner' && (
        <Card className="bg-amber-500/5 backdrop-blur-sm border-amber-500/20 p-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center">
              <Crown className="w-6 h-6 text-amber-400" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <p className="text-lg font-semibold text-white">{profile.full_name}</p>
                <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30 text-xs">
                  Proprietário
                </Badge>
              </div>
              <p className="text-sm text-slate-400 mt-1">
                Controle total: Admin + Gerente + Corretor. Você delega e gerencia toda a equipe.
              </p>
              <div className="flex gap-2 mt-2">
                <Badge variant="outline" className="text-xs text-indigo-300 border-indigo-500/30">Admin</Badge>
                <Badge variant="outline" className="text-xs text-emerald-300 border-emerald-500/30">Gerente</Badge>
                <Badge variant="outline" className="text-xs text-sky-300 border-sky-500/30">Corretor</Badge>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Pending approvals */}
      {pending.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-amber-400 flex items-center gap-2">
            <UserCheck className="w-5 h-5" />
            Aguardando Aprovação ({pending.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pending.map((member) => (
              <Card key={member.id} className="bg-amber-500/5 backdrop-blur-sm border-amber-500/20 p-5">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-300 font-medium">
                    {member.full_name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-white">{member.full_name}</p>
                    <p className="text-xs text-slate-400 capitalize">{member.role}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleApprove(member.id)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                    >
                      <UserCheck className="w-3 h-3 mr-1" />
                      Aprovar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleReject(member.id)}
                      className="text-red-400 hover:text-red-300 hover:bg-red-500/10 text-xs"
                    >
                      <UserX className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Approved members */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Users className="w-5 h-5" />
          Membros Ativos ({approved.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {approved.map((member) => {
            const isCurrentUser = member.id === profile?.id;
            const isOwner = member.role === 'owner';

            return (
              <Card key={member.id} className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-5">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-medium ${
                    isOwner ? 'bg-amber-500/20 text-amber-300' : 'bg-indigo-500/20 text-indigo-300'
                  }`}>
                    {isOwner ? (
                      <Crown className="w-5 h-5" />
                    ) : (
                      member.full_name?.charAt(0)?.toUpperCase() || 'U'
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-white truncate">{member.full_name}</p>
                      {member.is_online && (
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      )}
                    </div>
                    <Badge className={`mt-1 text-xs ${ROLE_COLORS[member.role] || ROLE_COLORS.corretor}`}>
                      {ROLE_LABELS[member.role] || member.role}
                    </Badge>
                    {!isOwner && !isCurrentUser && profile?.role === 'owner' && (
                      <div className="flex items-center gap-2 mt-3">
                        <Select
                          value={member.role}
                          onValueChange={(val) => handleRoleChange(member.id, val)}
                        >
                          <SelectTrigger className="h-7 text-xs bg-white/5 border-white/10 text-white w-[120px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-[#1e293b] border-white/10">
                            <SelectItem value="gerente" className="text-white">Gerente</SelectItem>
                            <SelectItem value="corretor" className="text-white">Corretor</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleRemove(member.id)}
                          className="h-7 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        >
                          Remover
                        </Button>
                      </div>
                    )}
                    {isOwner && (
                      <p className="text-xs text-amber-400/70 mt-2">Controle total do sistema</p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}