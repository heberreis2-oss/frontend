import { useState, useRef } from 'react';
import { supabase, TABLES } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Camera, Save, User } from 'lucide-react';
import { toast } from 'sonner';

export default function Profile() {
  const { user, profile, refetchProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('profile_pictures')
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        // If storage bucket doesn't exist, use base64 data URL as fallback
        const reader = new FileReader();
        reader.onload = async (ev) => {
          const dataUrl = ev.target?.result as string;
          setAvatarUrl(dataUrl);
          await supabase
            .from(TABLES.profiles)
            .update({ avatar_url: dataUrl, updated_at: new Date().toISOString() })
            .eq('id', user.id);
          refetchProfile();
          toast.success('Foto atualizada com sucesso!');
        };
        reader.readAsDataURL(file);
      } else {
        const { data: urlData } = supabase.storage
          .from('profile_pictures')
          .getPublicUrl(filePath);

        const publicUrl = urlData.publicUrl;
        setAvatarUrl(publicUrl);

        await supabase
          .from(TABLES.profiles)
          .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
          .eq('id', user.id);

        refetchProfile();
        toast.success('Foto atualizada com sucesso!');
      }
    } catch {
      toast.error('Erro ao fazer upload da foto.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (!user) return;
    setSaving(true);

    const { error } = await supabase
      .from(TABLES.profiles)
      .update({
        full_name: fullName,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (error) {
      toast.error('Erro ao salvar perfil.');
    } else {
      toast.success('Perfil atualizado com sucesso!');
      refetchProfile();
    }
    setSaving(false);
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white">Meu Perfil</h1>
        <p className="text-slate-400 mt-1">Gerencie suas informações pessoais</p>
      </div>

      {/* Avatar */}
      <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Foto de Perfil</h3>
        <div className="flex items-center gap-6">
          <div className="relative">
            <div className="w-24 h-24 rounded-full overflow-hidden bg-indigo-500/20 border-2 border-indigo-500/30 flex items-center justify-center">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-10 h-10 text-indigo-400" />
              )}
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center text-white transition-colors"
            >
              <Camera className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </div>
          <div>
            <p className="text-sm text-white font-medium">
              {uploading ? 'Enviando...' : 'Clique no ícone para alterar'}
            </p>
            <p className="text-xs text-slate-400 mt-1">JPG, PNG ou GIF. Máximo 2MB.</p>
          </div>
        </div>
      </Card>

      {/* Info */}
      <Card className="bg-[#16213e]/60 backdrop-blur-sm border-white/10 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Informações Básicas</h3>
        <div className="space-y-4">
          <div>
            <Label className="text-slate-300 text-sm">Nome Completo</Label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 bg-white/5 border-white/10 text-white placeholder:text-slate-500"
              placeholder="Seu nome completo"
            />
          </div>
          <div>
            <Label className="text-slate-300 text-sm">Email</Label>
            <Input
              value={user?.email || ''}
              disabled
              className="mt-1 bg-white/5 border-white/10 text-slate-400"
            />
            <p className="text-xs text-slate-500 mt-1">O email não pode ser alterado.</p>
          </div>
          <div>
            <Label className="text-slate-300 text-sm">Função</Label>
            <Input
              value={
                profile?.role === 'owner'
                  ? 'Proprietário'
                  : profile?.role === 'admin'
                  ? 'Administrador'
                  : 'Corretor'
              }
              disabled
              className="mt-1 bg-white/5 border-white/10 text-slate-400"
            />
          </div>
        </div>
        <div className="mt-6">
          <Button
            onClick={handleSave}
            disabled={saving || !fullName.trim()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Save className="w-4 h-4 mr-2" />
            {saving ? 'Salvando...' : 'Salvar Alterações'}
          </Button>
        </div>
      </Card>
    </div>
  );
}