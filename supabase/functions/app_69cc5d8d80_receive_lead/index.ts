import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID();
  console.log(JSON.stringify({ requestId, method: req.method, url: req.url }));

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed. Use POST.' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Parse request body
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    console.error(JSON.stringify({ requestId, error: 'Invalid JSON body' }));
    return new Response(
      JSON.stringify({ error: 'Invalid JSON body' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  console.log(JSON.stringify({ requestId, body_keys: Object.keys(body) }));

  // Extract lead fields - flexible to accept various field names from GPTMaker
  const nome = (body.nome || body.name || body.Nome || body.Name || '') as string;
  const telefone = (body.telefone || body.phone || body.Telefone || body.Phone || body.whatsapp || body.Whatsapp || '') as string;
  const email = (body.email || body.Email || '') as string;
  const resumo = (body.resumo || body.summary || body.mensagem || body.message || body.Mensagem || '') as string;
  const observacoes = (body.observacoes || body.notes || body.observacao || body.Observacoes || '') as string;
  const canal = (body.canal || body.channel || body.Canal || 'GPTMaker') as string;
  const origem = (body.origem || body.source || body.Origem || 'GPTMaker') as string;

  // Validate required fields - at least nome or telefone
  if (!nome && !telefone) {
    console.error(JSON.stringify({ requestId, error: 'Missing required fields: nome or telefone' }));
    return new Response(
      JSON.stringify({ error: 'É necessário informar pelo menos o nome ou telefone do lead.' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Initialize Supabase client with service role key
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const TABLE_LEADS = 'app_69cc5d8d80_leads';
  const TABLE_HISTORY = 'app_69cc5d8d80_lead_history';

  const now = new Date().toISOString();

  // Insert lead
  const { data: lead, error: leadError } = await supabase
    .from(TABLE_LEADS)
    .insert({
      nome: nome || 'Lead GPTMaker',
      telefone: telefone || null,
      email: email || null,
      origem,
      canal,
      status: 'novo',
      resumo: resumo || null,
      observacoes: observacoes || null,
      corretor_id: null,
      created_at: now,
      updated_at: now,
    })
    .select('id, nome, telefone, email, status, created_at')
    .single();

  if (leadError) {
    console.error(JSON.stringify({ requestId, error: 'Failed to insert lead', details: leadError }));
    return new Response(
      JSON.stringify({ error: 'Erro ao cadastrar lead', details: leadError.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Insert history entry
  const { error: historyError } = await supabase
    .from(TABLE_HISTORY)
    .insert({
      lead_id: lead.id,
      user_id: null,
      action: 'criado',
      description: `Lead recebido automaticamente via ${canal}`,
      old_status: null,
      new_status: 'novo',
      created_at: now,
    });

  if (historyError) {
    console.warn(JSON.stringify({ requestId, warning: 'Failed to insert history', details: historyError }));
  }

  console.log(JSON.stringify({ requestId, success: true, lead_id: lead.id }));

  return new Response(
    JSON.stringify({
      success: true,
      message: 'Lead cadastrado com sucesso!',
      lead: {
        id: lead.id,
        nome: lead.nome,
        telefone: lead.telefone,
        email: lead.email,
        status: lead.status,
        created_at: lead.created_at,
      },
    }),
    { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
});