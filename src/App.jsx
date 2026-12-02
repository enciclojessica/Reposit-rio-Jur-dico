import { useEffect, useState, useCallback, useRef, Component } from 'react'
import { supabase } from './supabase'
import { useTheme } from './theme'
import Auth from './components/Auth'
import EntradaList from './components/EntradaList'
import EntradaDetail from './components/EntradaDetail'
import EntradaForm from './components/EntradaForm'
import BuscaPeca from './components/BuscaPeca'
import Membros from './components/Membros'
import AcessoPendente from './components/AcessoPendente'
import Atualizacoes from './components/Atualizacoes'
import Alertas from './components/Alertas'
import EditorPecas from './components/EditorPecas'
import Dashboard from './components/Dashboard'
import IndiceRemissivo from './components/IndiceRemissivo'
import ComparadorTeses from './components/ComparadorTeses'
import PainelMetricas from './components/PainelMetricas'
import TourGuiado from './components/TourGuiado'
import CommandPalette from './components/CommandPalette'
import Hoje from './components/Hoje'
import RedefinirSenha from './components/RedefinirSenha'
import EntradaPublica from './components/EntradaPublica'
import VitrinePublica from './components/VitrinePublica'
import LegislacaoPublica from './components/LegislacaoPublica'
import PaginaLegal from './components/PaginaLegal'
import Landing from './components/Landing'
import { TERMOS_DE_USO, POLITICA_PRIVACIDADE } from './data/textosLegais'
import ImportacaoLote from './components/ImportacaoLote'
import ImportarLegislacao from './components/ImportarLegislacao'
import ImportarHub from './components/ImportarHub'
import Legislacao from './components/Legislacao'
import AcervoTabs from './components/AcervoTabs'
import ExtrairPeticao from './components/ExtrairPeticao'
import InstalarApp from './components/InstalarApp'
import AtualizacaoApp from './components/AtualizacaoApp'
import JurisprudenciaSearch from './components/JurisprudenciaSearch'
import Configuracoes from './components/Configuracoes'
import { exportarPlanilhaTeses } from './utils/exportarTeses'
import { Lock, LogOut, Download, Trash2, AlertTriangle } from 'lucide-react'
import SinoNotificacoes from './components/SinoNotificacoes'
import SeletorTema from './components/SeletorTema'
import { exportarRepositorioDocx } from './utils/exportarRepositorio'
import { AREAS, ROLE_COR, ROLE_LABEL, buscarTodasLinhas } from './shared'
import { TagPill } from './components/TagInput'
import { VIEWS } from './data/views'
import { TITULOS_VIEWS } from './data/titulosViews'
import Sidebar from './components/Sidebar'
import MobileHeader from './components/MobileHeader'
import MobileNav from './components/MobileNav'
import { correspondeABusca } from './utils/buscaAcervo'

class ErrorBoundary extends Component {
  constructor(p) { super(p); this.state = { error: null } }
  static getDerivedStateFromError(e) { return { error: e } }
  componentDidCatch(e, info) { console.error('EntradaDetail crash:', e, info) }
  render() {
    if (this.state.error) return (
      <div style={{ padding: 24, color: '#991b1b', fontFamily: 'monospace', fontSize: 13, background: '#fee2e2', borderRadius: 10, margin: 16 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Erro ao abrir entrada:</div>
        <div style={{ opacity: 0.8 }}>{String(this.state.error?.message || this.state.error)}</div>
        <button onClick={() => this.setState({ error: null })} style={{ marginTop: 12, padding: '6px 14px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontFamily: 'monospace' }}>
          Fechar
        </button>
      </div>
    )
    return this.props.children
  }
}

// VIEWS importado de ./data/views.js


function useIsMobile() {
  const [mobile, setMobile] = useState(window.innerWidth < 768)
  useEffect(() => {
    const fn = () => setMobile(window.innerWidth < 768)
    window.addEventListener('resize', fn)
    return () => window.removeEventListener('resize', fn)
  }, [])
  return mobile
}

async function gerarPlanilhaTeses() {
  // Busca todas as entradas do repositório e gera planilha XLSX
  const data = await buscarTodasLinhas(() => supabase
    .from('entradas').select('area,tipo,tema,fonte,referencia,teses,tags,status').order('area'))
  if (!data?.length) { alert('Nenhuma entrada no repositório.'); return }

  const XLSX = (await import('xlsx'))
  const linhas = []
  data.forEach(e => {
    const teses = Array.isArray(e.teses) ? e.teses : []
    if (teses.length === 0) {
      linhas.push({ Área: e.area, Tipo: e.tipo, Tema: e.tema, Fonte: e.fonte,
        Referência: e.referencia, Tese: '', Fundamento: '', Aplicação: '', Status: e.status,
        Tags: (e.tags||[]).join(', ') })
    } else {
      teses.forEach(t => {
        linhas.push({ Área: e.area, Tipo: e.tipo, Tema: e.tema, Fonte: e.fonte,
          Referência: e.referencia,
          Tese: t.tese_assunto || t.ratio_decidendi || '',
          Fundamento: t.fundamentacao_legal || '',
          Aplicação: t.aplicacao_pratica || '',
          Status: e.status, Tags: (e.tags||[]).join(', ') })
      })
    }
  })

  const ws = XLSX.utils.json_to_sheet(linhas)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Teses')
  // Largura das colunas
  ws['!cols'] = [8,8,30,12,18,40,25,25,8,20].map(w => ({ wch: w }))
  XLSX.writeFile(wb, `themisjur_teses_${new Date().toISOString().slice(0,10)}.xlsx`)
}

export default function App() {
  // Leitura offline: os dados do acervo (Supabase REST) já ficam em cache
  // por 24h via runtimeCaching (NetworkFirst, configurado em vite.config.js)
  // — assim que carregado uma vez online, o acervo inteiro (favoritos
  // inclusos) continua legível sem internet. Esse estado só existe pra
  // avisar a pessoa disso; sem aviso, os ~8s de timeout de rede até cair
  // no cache pareceriam trava, não leitura offline funcionando.
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  useEffect(() => {
    const marcarOnline = () => setOnline(true)
    const marcarOffline = () => setOnline(false)
    window.addEventListener('online', marcarOnline)
    window.addEventListener('offline', marcarOffline)
    return () => {
      window.removeEventListener('online', marcarOnline)
      window.removeEventListener('offline', marcarOffline)
    }
  }, [])
  const { theme, mode, isDark, toggle } = useTheme()
  const [session, setSession]       = useState(null)
  const logoutManualRef = useRef(false)
  const sessionAnteriorRef = useRef(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [membro, setMembro]         = useState(null)   // { role, nome, email }
  const [membroLoading, setMembroLoading] = useState(false)
  const [tourManual, setTourManual] = useState(false) // "Conhecer o app": reabre o tour de boas-vindas
  const [membroVerificado, setMembroVerificado] = useState(false) // true quando a checagem de membro terminou
  const [entradas, setEntradas]     = useState([])
  const [favoritos, setFavoritos]   = useState(new Set())
  const [view, setView]             = useState(VIEWS.HOJE)
  const [areaFilter, setAreaFilter] = useState('all')
  const [tipoFilter, setTipoFilter]   = useState('all')
  const [importarAba, setImportarAba]   = useState('planilha')
  const [tagFilter, setTagFilter]   = useState(null)
  const [ordenacao, setOrdenacao]    = useState('data_desc')
  const [search, setSearch]         = useState('')
  const [modoSemantico, setModoSemantico] = useState(false)
  const [historicoBusca, setHistoricoBusca] = useState([])
  const [showHistorico, setShowHistorico] = useState(false)
  const [buscandoSem, setBuscandoSem]   = useState(false)
  const [resultadosSem, setResultadosSem] = useState(null) // null = não buscado ainda
  const [erroSem, setErroSem]           = useState('')
  const [selected, setSelected]     = useState(null)
  // Tela de onde a entrada foi aberta (ex.: Busca para Peça), para o "Voltar" retornar a ela
  const [origemDetalhe, setOrigemDetalhe] = useState(null)
  const [legislacaoPreFiltro, setLegislacaoPreFiltro] = useState(null)
  const [comparadorPrefilA, setComparadorPrefilA] = useState(null)
  const [paletaAberta, setPaletaAberta] = useState(false)
  const [modoFoco, setModoFoco] = useState(false)
  useEffect(() => { if (view !== VIEWS.DETAIL) setModoFoco(false) }, [view])
  useEffect(() => { if (view !== VIEWS.DETAIL && view !== VIEWS.EDIT) setOrigemDetalhe(null) }, [view])
  const [saving, setSaving]         = useState(false)
  const [toast, setToast]           = useState(null)
  const [showLogin, setShowLogin]   = useState(false)
  const [telaAuthInicial, setTelaAuthInicial] = useState('login')
  const [prefillEntry, setPrefillEntry] = useState(null)
  const [temaAlertaPrefill, setTemaAlertaPrefill] = useState(null)
  const [recuperandoSenha, setRecuperandoSenha] = useState(false)
  const [entradaPublicaId, setEntradaPublicaId] = useState(null)
  const [mostrarVitrine, setMostrarVitrine] = useState(false)
  const [legislacaoPublica, setLegislacaoPublica] = useState(null)
  const [paginaLegal, setPaginaLegal] = useState(null) // 'termos' | 'privacidade' | null
  const [conviteToken, setConviteToken] = useState(null)
  const [aceitandoConvite, setAceitandoConvite] = useState(false)
  const [exportandoRepo, setExportandoRepo] = useState(false)
  const [exportandoTeses, setExportandoTeses] = useState(false)
  const [confirmLimpar, setConfirmLimpar]   = useState(false)
  const [limpandoRepo, setLimpandoRepo]     = useState(false)
  const [countLegislacao, setCountLegislacao] = useState(0)

  useEffect(() => {
    supabase.from('legislacao_publica').select('id', { count: 'exact', head: true })
      .eq('vigente', true)
      .then(({ count }) => setCountLegislacao(count || 0))
  }, [])
  const isMobile = useIsMobile()
  const [maisAberto, setMaisAberto] = useState(false)

  // Sem registro em membros não há papel: o acesso é por convite ou por aprovação (ver AcessoPendente).
  const role     = membro?.role || null
  const isOwner  = session?.user?.email === 'foxjessica01@gmail.com'
  const isAdmin  = role === 'admin' || isOwner
  const isEditor = role === 'editor' || isAdmin
  const isMembro = !!membro
  // Quem está logado e se já foi aprovado: o RLS de `entradas` depende dos dois
  // (`is_member()` exige `aprovado`), então a lista recarrega quando mudam.
  const usuarioId      = session?.user?.id || null
  const membroAprovado = !!membro?.aprovado
  // Recursos de IA opcionais (ex: Busca para Peça com IA): admin sempre tem
  // acesso; demais membros só se marcados manualmente como pago=true.
  const podeUsarIA = isAdmin || !!membro?.pago

  // ── Ler token de convite na URL ────────────────────────────────────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('convite')
    if (token) {
      setConviteToken(token)
      window.history.replaceState({}, '', window.location.pathname)
    }
    const entradaParam = params.get('entrada')
    if (entradaParam) {
      setEntradaPublicaId(entradaParam)
      window.history.replaceState({}, '', window.location.pathname)
    }
    const vitrineParam = params.get('vitrine')
    if (vitrineParam) {
      setMostrarVitrine(true)
      window.history.replaceState({}, '', window.location.pathname)
    }
    const leiParam = params.get('lei')
    const artParam = params.get('art')
    if (leiParam && artParam) {
      // artParam pode vir com sufixo de letra (ex.: "1358-D"), presente em
      // artigos que compartilham o numero-base com outros no banco (só o
      // titulo os distingue) — ver mesma lógica em api/legislacao.js.
      const m = String(artParam).match(/^(\d+)(?:-([a-zA-Z](?:-[a-zA-Z])?))?$/)
      setLegislacaoPublica({ codigo: leiParam, numero: parseInt(m?.[1] || artParam, 10), sufixo: m?.[2]?.toUpperCase() || null })
      window.history.replaceState({}, '', window.location.pathname)
    }
    const paginaParam = params.get('pagina')
    if (paginaParam === 'termos' || paginaParam === 'privacidade') {
      // Mantém a URL (?pagina=...) para que ela seja indexável sem redirecionamento.
      setPaginaLegal(paginaParam)
    }
  }, [])

  // ── Auth ───────────────────────────────────────────────────────────────
  useEffect(() => {
    // Se getSession() nunca responder (rede instável, service worker preso
    // numa versão antiga), a tela de "Carregando..." travava pra sempre —
    // sem limite de tempo, sem saída. Trava real vista em produção. Depois
    // de 8s sem resposta, segue sem sessão em vez de ficar preso.
    let resolvido = false
    const timeoutSeguranca = setTimeout(() => {
      if (!resolvido) { resolvido = true; setAuthLoading(false) }
    }, 8000)

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (resolvido) return
      resolvido = true
      clearTimeout(timeoutSeguranca)
      setSession(session)
      setAuthLoading(false)
    }).catch(() => {
      if (resolvido) return
      resolvido = true
      clearTimeout(timeoutSeguranca)
      setAuthLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecuperandoSenha(true)
      else if (s) setShowLogin(false)
      else if (event === 'SIGNED_OUT') {
        // Distingue "cliquei em Sair" de "minha sessão expirou sozinha" —
        // Supabase dispara o mesmo evento SIGNED_OUT nos dois casos. Sem
        // essa distinção, quem tivesse a sessão expirada no meio do uso
        // só via a tela de login voltar, sem entender por quê.
        if (logoutManualRef.current) {
          logoutManualRef.current = false
        } else if (sessionAnteriorRef.current) {
          notify('Sua sessão expirou. Entre novamente para continuar.', 'err')
        }
      }
      sessionAnteriorRef.current = !!s
    })
    return () => { subscription.unsubscribe(); clearTimeout(timeoutSeguranca) }
  }, [])

  // ── Carregar perfil de membro após login ───────────────────────────────
  useEffect(() => {
    if (!session) { setMembro(null); setMembroVerificado(false); return }
    setMembroLoading(true)
    setMembroVerificado(false)

    async function verificarMembro() {
      const { data } = await supabase
        .from('membros').select('*').eq('user_id', session.user.id).single()

      // Já aprovado, ou pendente sem convite em mãos: só tenta a aprovação automática por domínio.
      if (data && (data.aprovado || !conviteToken)) {
        setMembro(data)
        if (!data.aprovado) await tentarAprovacaoAutomatica()
        setMembroVerificado(true)
        setMembroLoading(false)
        return
      }
      if (data) setMembro(data) // pendente com convite: aplica o convite abaixo

      // Não é membro aprovado — verificar se tem convite pendente
      if (conviteToken) {
        setAceitandoConvite(true)
        try {
          const res = await fetch('/api/aceitar-convite', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              token: conviteToken,
              nome: session.user.user_metadata?.full_name || null,
              telefone: session.user.user_metadata?.telefone || null,
            }),
          })
          const json = await res.json()
          if (json.ok) {
            // Buscar membro recém-criado
            const { data: novoMembro } = await supabase
              .from('membros').select('*').eq('user_id', session.user.id).single()
            setMembro(novoMembro)
            setConviteToken(null)
          } else {
            notify(json.error || 'Não foi possível aceitar o convite.', 'err')
            setConviteToken(null)
          }
        } catch {
          notify('Erro ao aceitar o convite. Tente novamente.', 'err')
          setConviteToken(null)
        }
        setAceitandoConvite(false)
      } else {
        // Cadastro sem convite (QR code do site): registra como leitor PENDENTE. A política membros_insert só
        // aceita role='leitor', pago=false e aprovado=false; a liberação vem da curadoria (tela Membros) ou,
        // com e-mail confirmado em domínio aprovado, da função aprovar_por_dominio.
        const { data: novoMembro, error: erroAuto } = await supabase
          .from('membros')
          .insert({
            user_id: session.user.id,
            email: session.user.email,
            nome: session.user.user_metadata?.full_name || null,
            telefone: session.user.user_metadata?.telefone || null,
            role: 'leitor',
            pago: false,
            aprovado: false,
          })
          .select().single()
        if (!erroAuto) {
          setMembro(novoMembro)
          await tentarAprovacaoAutomatica()
        }
      }

      setMembroVerificado(true)
      setMembroLoading(false)
    }

    verificarMembro()
  }, [session, conviteToken])

  // Aprovação automática: o banco só libera com e-mail confirmado e domínio exato em dominios_aprovados.
  async function tentarAprovacaoAutomatica() {
    if (!session) return false
    const { data: liberado, error } = await supabase.rpc('aprovar_por_dominio')
    if (error || !liberado) return false
    const { data: atualizado } = await supabase
      .from('membros').select('*').eq('user_id', session.user.id).single()
    if (atualizado) setMembro(atualizado)
    return !!atualizado?.aprovado
  }

  // Cadastro que ficou aguardando aprovação: avisa a curadoria (sino e e-mail). O servidor manda uma vez só por cadastro.
  const avisoCadastroRef = useRef(false)
  useEffect(() => {
    if (!session || !membroVerificado || !membro || membro.aprovado || isOwner || avisoCadastroRef.current) return
    avisoCadastroRef.current = true
    supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token
      if (!token) return
      return fetch('/api/notificacoes', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: 'novo_cadastro' }),
      })
    }).catch(err => console.warn('Aviso de cadastro pendente não enviado:', err))
  }, [session, membroVerificado, membro, isOwner])

  // ── Carregar favoritos do usuário logado ────────────────────────────────
  useEffect(() => {
    if (!session) { setFavoritos(new Set()); return }
    supabase.from('favoritos').select('entrada_id').eq('user_id', session.user.id)
      .then(({ data }) => setFavoritos(new Set((data || []).map(f => f.entrada_id))))
  }, [session])

  // ── Carregar histórico de busca, migrando o legado do localStorage ─────
  useEffect(() => {
    if (!session?.user?.id) { setHistoricoBusca([]); return }
    async function carregar() {
      const { data } = await supabase.from('historico_busca')
        .select('termo').eq('user_id', session.user.id)
        .order('buscado_em', { ascending: false }).limit(5)

      if (data && data.length > 0) {
        setHistoricoBusca(data.map(d => d.termo))
        return
      }

      // Sem histórico no Supabase ainda: migra o que tiver no localStorage.
      let legado = []
      try { legado = JSON.parse(localStorage.getItem('rj_busca_historico') || '[]') } catch {}
      if (legado.length > 0) {
        setHistoricoBusca(legado)
        await supabase.from('historico_busca').upsert(
          legado.map(termo => ({ user_id: session.user.id, termo })),
          { onConflict: 'user_id,termo' }
        )
        localStorage.removeItem('rj_busca_historico')
      }
    }
    carregar()
  }, [session?.user?.id])

  async function alternarFavorito(entradaId) {
    if (!session) return
    const jaFavoritado = favoritos.has(entradaId)
    if (jaFavoritado) {
      await supabase.from('favoritos').delete().eq('user_id', session.user.id).eq('entrada_id', entradaId)
      setFavoritos(prev => { const next = new Set(prev); next.delete(entradaId); return next })
    } else {
      await supabase.from('favoritos').insert({ user_id: session.user.id, entrada_id: entradaId })
      setFavoritos(prev => new Set(prev).add(entradaId))
    }
  }

  // ── Entradas (leitura pública) ─────────────────────────────────────────
  // Atalhos de teclado globais
  useEffect(() => {
    function handler(e) {
      // Cmd/Ctrl+K funciona mesmo com foco num campo de texto — é o
      // padrão esperado desse atalho, diferente de "/" ou "n" que
      // atrapalhariam quem está digitando.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletaAberta(a => !a)
        return
      }

      const tag = document.activeElement?.tagName
      const editando = ['INPUT','TEXTAREA','SELECT'].includes(tag)
      if (editando) return

      // / — focar busca
      // Ctrl+G ou Ctrl+Shift+G: gerar planilha de teses global
      if (e.ctrlKey && e.shiftKey && e.key === 'G') {
        e.preventDefault()
        gerarPlanilhaTeses()
        return
      }
      if (e.key === '/' && view === VIEWS.HOME) {
        e.preventDefault()
        document.querySelector('input[placeholder*="Buscar"]')?.focus()
      }
      // N — nova entrada
      if ((e.key === 'n' || e.key === 'N') && isEditor && view !== VIEWS.ADD) {
        e.preventDefault()
        setPrefillEntry(null); setView(VIEWS.ADD)
      }
      // Esc — voltar à lista ou fechar mais
      if (e.key === 'Escape') {
        if (maisAberto) { setMaisAberto(false); return }
        if (view !== VIEWS.HOME) setView(VIEWS.HOME)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [view, isEditor, maisAberto])

  const loadEntradas = useCallback(async () => {
    const data = await buscarTodasLinhas(() => supabase
      .from('entradas').select('*').order('criado_em', { ascending: false }))
    setEntradas(data)
  }, [])

  // Recarrega também no login, no logout e na aprovação (usuarioId e
  // membroAprovado): antes a lista só carregava uma vez, então quem entrava
  // sem recarregar a página via só o acervo público (157 em vez de 199), e
  // quem saía continuava com as entradas restritas na tela.
  useEffect(() => {
    if (authLoading) return
    loadEntradas()
    const channel = supabase.channel('entradas-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entradas' }, loadEntradas)
      .subscribe()
    // O Realtime não está ligado para `entradas` no banco: sem isto, a lista (e o Início) só atualiza ao recarregar a página.
    // Recarrega ao voltar para a aba, no máximo uma vez a cada 30 segundos.
    let ultimaCarga = Date.now()
    const aoVoltar = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - ultimaCarga < 30000) return
      ultimaCarga = Date.now()
      loadEntradas()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar)
      supabase.removeChannel(channel)
    }
  }, [authLoading, loadEntradas, usuarioId, membroAprovado])


  async function buscarSemantico() {
    if (!search.trim() || buscandoSem) return
    setBuscandoSem(true)
    setResultadosSem(null)
    setErroSem('')
    // Salvar no histórico
    setHistoricoBusca(prev => [search, ...prev.filter(h => h !== search)].slice(0, 5))
    if (session?.user?.id) {
      // Mesmo bug de fire-and-forget: sem .then(), a requisição nunca
      // dispara de verdade no supabase-js.
      supabase.from('historico_busca').upsert(
        { user_id: session.user.id, termo: search, buscado_em: new Date().toISOString() },
        { onConflict: 'user_id,termo' }
      ).then(() => {})
    }
    try {
      const { data: { session: sessaoAtual } } = await supabase.auth.getSession()
      if (!sessaoAtual) throw new Error('Sessão expirada. Faça login novamente.')

      const res = await fetch('/api/busca-semantica', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + sessaoAtual.access_token,
        },
        body: JSON.stringify({ query: search, entradas }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setResultadosSem(json.resultados || [])
    } catch (err) {
      setErroSem('Erro na busca: ' + err.message)
    }
    setBuscandoSem(false)
  }

  // Limpar resultados semânticos ao trocar modo ou limpar busca
  function handleSearchChange(val) {
    setSearch(val)
    if (resultadosSem !== null) setResultadosSem(null)
  }

  const todasAsTags = [...new Set(entradas.flatMap(e => e.tags || []))].sort()

  function ordenarEntradas(lista) {
    const l = [...lista]
    switch (ordenacao) {
      case 'data_asc':  return l.sort((a,b) => new Date(a.criado_em) - new Date(b.criado_em))
      case 'tema_az':   return l.sort((a,b) => (a.tema||'').localeCompare(b.tema||'', 'pt-BR'))
      case 'tema_za':   return l.sort((a,b) => (b.tema||'').localeCompare(a.tema||'', 'pt-BR'))
      case 'fonte':     return l.sort((a,b) => (a.fonte||'').localeCompare(b.fonte||'', 'pt-BR'))
      default:          return l.sort((a,b) => new Date(b.criado_em) - new Date(a.criado_em))
    }
  }

  // No modo semântico com resultado, usar ordem e IDs retornados pela IA
  const filteredSemantico = resultadosSem !== null
    ? resultadosSem
        .map(r => ({ ...entradas.find(e => e.id === r.id), _relevancia: r.relevancia, _motivo: r.motivo }))
        .filter(e => e.id)
    : null

  const filteredRaw = filteredSemantico !== null
    ? filteredSemantico
    : entradas.filter(e => {
      const areaOk = areaFilter === 'all' || e.area === areaFilter
      const tipoOk = tipoFilter === 'all' || e.tipo === tipoFilter
      if (!tipoOk) return false
      if (!areaOk) return false
      const tag = !tagFilter || (e.tags || []).includes(tagFilter)
      if (!tag) return false
      if (!search) return true
      // Busca direta no acervo, sem IA: ignora acento, plural e gênero e exige todas as palavras.
      return correspondeABusca(e, search)
    })

  const filtered = filteredSemantico !== null ? filteredRaw : ordenarEntradas(filteredRaw)

  function requireEditor(action) {
    if (!isEditor) { notify('Permissão insuficiente.', 'err'); return false }
    action(); return true
  }

async function handleSave(entry) {
    setSaving(true)
    const payload = {
      area: entry.area, tema: entry.tema, tipo: entry.tipo,
      fonte: entry.fonte, referencia: entry.referencia, url: entry.url,
      teses: entry.teses, criado_por: session.user.id,
      ia_status: entry.ia_status || 'manual',
    }
    const autor = membro?.nome || session.user.email
    if (view === VIEWS.ADD) {
      payload.historico = [{ data: new Date().toISOString(), descricao: `Criada por ${autor}` }]
      const { error } = await supabase.from('entradas').insert(payload)
      if (error) notify('Erro ao salvar.', 'err')
      else { notify('Entrada salva.'); setPrefillEntry(null); setView(VIEWS.HOME) }
    } else {
      const CAMPOS = { area: 'Área', tema: 'Tema', tipo: 'Tipo', fonte: 'Fonte', referencia: 'Referência', url: 'URL' }
      const alterados = Object.keys(CAMPOS).filter(c => (selected?.[c] || '') !== (entry[c] || '')).map(c => CAMPOS[c])
      if (JSON.stringify(selected?.teses || []) !== JSON.stringify(entry.teses || [])) alterados.push('Teses')
      const descricao = alterados.length ? `${alterados.join(', ')} alterado(s) por ${autor}` : `Editada por ${autor}`
      payload.historico = [...(selected?.historico || []), { data: new Date().toISOString(), descricao }]

      const { error } = await supabase.from('entradas').update(payload).eq('id', selected.id)
      if (error) notify('Erro ao editar.', 'err')
      else { notify('Entrada atualizada.'); setView(VIEWS.DETAIL) }
    }
    setSaving(false)
  }

  async function handleDuplicar(entry) {
    const payload = {
      area: entry.area, tipo: entry.tipo,
      tema: `${entry.tema} (cópia)`,
      fonte: entry.fonte, referencia: entry.referencia,
      url: entry.url, teses: entry.teses,
      status: 'vigente', tags: entry.tags || [],
      criado_por: session.user.id,
    }
    const { data, error } = await supabase.from('entradas').insert(payload).select().single()
    if (error) notify('Erro ao duplicar.', 'err')
    else {
      notify('Entrada duplicada.')
      setSelected(data)
      setView(VIEWS.DETAIL)
    }
  }

  async function handleDelete() {
    if (!confirm('Remover esta entrada permanentemente?')) return
    const { error } = await supabase.from('entradas').delete().eq('id', selected.id)
    if (error) notify('Erro ao remover.', 'err')
    else { notify('Entrada removida.'); setSelected(null); setView(VIEWS.HOME) }
  }

  async function limparTodoRepositorio() {
    const OWNER = 'foxjessica01@gmail.com'
    if (session?.user?.email !== OWNER) { notify('Apenas a proprietária pode limpar o repositório.', 'err'); return }
    setLimpandoRepo(true)
    try {
      const { error } = await supabase.from('entradas').delete().neq('id', '00000000-0000-0000-0000-000000000000')
      if (error) { notify('Erro ao limpar repositório.', 'err') }
      else {
        setEntradas([])
        setSelected(null)
        setView(VIEWS.HOME)
        notify('Repositório limpo. Todas as entradas foram removidas.')
      }
    } catch (e) { notify('Erro inesperado.', 'err') }
    setLimpandoRepo(false)
    setConfirmLimpar(false)
  }

  function handleImportarPesquisa(entrada) {
    if (!isEditor) { notify('Apenas editores podem importar entradas.', 'err'); return }
    setPrefillEntry(entrada)
    setView(VIEWS.ADD)
    notify('Complete as teses e salve.')
  }

  function notify(msg, type = 'ok') {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  async function exportarTesesPlanilha() {
    if (exportandoTeses || !entradas.length) return
    setExportandoTeses(true)
    try { exportarPlanilhaTeses(entradas) }
    catch (e) { console.error(e); notify('Erro ao exportar planilha.', 'err') }
    setExportandoTeses(false)
  }

  async function exportarRepo() {
    if (exportandoRepo || !entradas.length) return
    setExportandoRepo(true)
    try { await exportarRepositorioDocx(entradas) }
    catch (e) { console.error(e); notify('Erro ao exportar.', 'err') }
    setExportandoRepo(false)
  }

  // ── Loading states ─────────────────────────────────────────────────────
  // Vista pública de entrada compartilhada — sem autenticação
  if (entradaPublicaId) return (
    <EntradaPublica
      entradaId={entradaPublicaId}
      onFechar={() => setEntradaPublicaId(null)}
    />
  )

  if (mostrarVitrine) return (
    <VitrinePublica
      onAbrirEntrada={(id) => setEntradaPublicaId(id)}
      onEntrar={() => { setMostrarVitrine(false); setTelaAuthInicial('register'); setShowLogin(true) }}
    />
  )

  if (legislacaoPublica) return (
    <LegislacaoPublica
      codigo={legislacaoPublica.codigo}
      numero={legislacaoPublica.numero}
      sufixo={legislacaoPublica.sufixo}
      onFechar={() => setLegislacaoPublica(null)}
    />
  )

  if (paginaLegal) return (
    <PaginaLegal
      documento={paginaLegal === 'termos' ? TERMOS_DE_USO : POLITICA_PRIVACIDADE}
      onFechar={() => { setPaginaLegal(null); window.history.replaceState({}, '', window.location.pathname) }}
    />
  )

  if (authLoading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: theme.bg, color: theme.gold, fontFamily: 'Inter, sans-serif', fontSize: 18 }}>
      Carregando...
    </div>
  )

  if (recuperandoSenha) return (
    <RedefinirSenha onConcluido={() => { setRecuperandoSenha(false); notify('Senha atualizada. Você já pode continuar.') }} />
  )

  if (aceitandoConvite) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: theme.bg, color: theme.gold, fontFamily: 'Inter, sans-serif', fontSize: 16, flexDirection: 'column', gap: 16 }}>
      Ativando seu acesso…
    </div>
  )

  if (showLogin) return (
    <div>
      <button onClick={() => setShowLogin(false)} style={{
        position: 'fixed', top: 16, left: 16, zIndex: 200,
        background: theme.btnMutedBg, border: `1px solid ${theme.border}`,
        borderRadius: 6, padding: '10px 18px', color: theme.text,
        fontSize: 13, lineHeight: 1.2, fontWeight: 600, cursor: 'pointer', fontFamily: "'Inter', sans-serif",
      }}>← Voltar</button>
      <Auth conviteToken={conviteToken} telaInicial={telaAuthInicial} />
    </div>
  )

  // Visitante sem conta, sem ter clicado em entrar ainda: página de
  // apresentação, não o shell do app. Os deep links (?entrada=, ?lei=,
  // ?pagina=) já foram tratados mais acima e nunca chegam aqui.
  if (!session && !showLogin) return (
    <Landing onEntrar={(tela) => { setTelaAuthInicial(tela || 'login'); setShowLogin(true) }} />
  )

  // Logado, mas ainda sem aprovação (ou sem registro de membro): nada do acervo é mostrado.
  // A titular (isOwner) nunca fica de fora, mesmo que o registro dela falhe ao carregar.
  if (session && !membroVerificado && !isOwner) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: theme.bg, color: theme.gold, fontFamily: 'Inter, sans-serif', fontSize: 16 }}>
      Verificando seu acesso…
    </div>
  )
  if (session && membroVerificado && !isOwner && !membro?.aprovado) return (
    <AcessoPendente
      email={session.user.email}
      temRegistro={!!membro}
      onVerificar={tentarAprovacaoAutomatica}
      onSair={() => { logoutManualRef.current = true; supabase.auth.signOut() }}
    />
  )

  const sidebarItems = [
    { id: 'all', label: 'Todas as Áreas', count: entradas.length, color: theme.gold },
    ...Object.entries(AREAS).map(([k, v]) => ({
      id: k, label: k, color: v.color, icon: v.icon,
      count: k === 'Legislação' ? countLegislacao : entradas.filter(e => e.area === k).length,
    }))
  ]

  // ── Sidebar ────────────────────────────────────────────────────────────

  // MobileHeader e MobileNav extraídos para src/components/

  // ── Conteúdo ───────────────────────────────────────────────────────────
  function renderContent() {
    switch (view) {
      case VIEWS.ATUALIZACOES:
        return isAdmin
          ? <div className="fade-up"><Atualizacoes /></div>
          : null

      case VIEWS.MEMBROS:
        return isAdmin
          ? <div className="fade-up"><Membros session={session} /></div>
          : null

case VIEWS.JURISPRUDENCIA:
        return (
          <div className="fade-up" style={{ padding: '20px 24px' }}>
            <JurisprudenciaSearch session={session} theme={theme} podeUsarIA={podeUsarIA} />
          </div>
        )

      case VIEWS.CONFIG:
        return (
          <div className="fade-up">
            <Configuracoes session={session} membro={membro} entradas={entradas} />
          </div>
        )

      case VIEWS.LEG_VIEW:
        return (
          <div className="fade-up">
            <AcervoTabs theme={theme} ativo="legislacao" onMudar={aba => setView(aba === 'legislacao' ? VIEWS.LEG_VIEW : VIEWS.HOME)} />
            <Legislacao
              preFiltro={legislacaoPreFiltro} onPreFiltroConsumido={() => setLegislacaoPreFiltro(null)}
              entradas={entradas}
              onAbrirEntrada={(entrada) => { setSelected(entrada); setView(VIEWS.DETAIL) }}
            />
          </div>
        )



      case VIEWS.EXTRAIR:
      case VIEWS.LEGISLACAO:
      case VIEWS.IMPORTAR:
        return <ImportarHub key="importar-hub" session={session} initialTab={importarAba} onAbaChange={setImportarAba} setView={setView} theme={theme} onImportar={handleImportarPesquisa} isEditor={isEditor} todasEntradas={entradas} onAtualizar={loadEntradas} />

      case VIEWS.HOJE:
        return <div className="fade-up"><Hoje entradas={entradas} session={session}
          onSelectEntrada={e => { setSelected(e); setView(VIEWS.DETAIL) }}
        /></div>

      case VIEWS.DASHBOARD:
        return <div className="fade-up"><Dashboard entradas={entradas} countLegislacao={countLegislacao} session={session}
          onCriarAlerta={area => { setTemaAlertaPrefill(area); setView(VIEWS.ALERTAS) }}
          onSelecionarArea={area => { setAreaFilter(area); setTipoFilter('all'); setView(VIEWS.HOME) }}
          onIrParaLegislacao={() => setView(VIEWS.LEG_VIEW)}
        /></div>

      case VIEWS.INDICE:
        return <div className="fade-up"><IndiceRemissivo entradas={entradas}
          onSelecionarTag={tag => { setTagFilter(tag); setAreaFilter('all'); setTipoFilter('all'); setView(VIEWS.HOME) }}
        /></div>

      case VIEWS.FAVORITOS:
        return (
          <div className="fade-up">
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 19, fontWeight: 600, color: theme.text, fontFamily: theme.fontTitle, marginBottom: 4 }}>Favoritos</div>
              <div style={{ fontSize: 12, color: theme.muted, fontStyle: 'italic', fontFamily: "'Inter', sans-serif" }}>
                Entradas que você marcou manualmente, só sua conta vê essa lista
              </div>
            </div>
            <EntradaList entradas={entradas.filter(e => favoritos.has(e.id))}
              onSelect={e => { setSelected(e); setView(VIEWS.DETAIL) }}
              isAdmin={isAdmin}
              favoritos={favoritos}
              onAlternarFavorito={alternarFavorito}
            />
          </div>
        )

      case VIEWS.COMPARAR:
        return <div className="fade-up"><ComparadorTeses entradas={entradas} prefilA={comparadorPrefilA} /></div>

      case VIEWS.METRICAS:
        if (!isAdmin) return <div className="fade-up"><div style={{ color: theme.muted, fontFamily: theme.fontSerif }}>Sem permissão pra ver esta tela.</div></div>
        return <div className="fade-up"><PainelMetricas entradas={entradas} /></div>

      case VIEWS.EDITOR:
        return (
          <div className="fade-up" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <EditorPecas entradas={entradas} session={session}/>
          </div>
        )

      case VIEWS.ALERTAS:
        return (
          <div className="fade-up"><Alertas session={session} membro={membro}
            temaPrefill={temaAlertaPrefill} onTemaPrefillConsumido={() => setTemaAlertaPrefill(null)}
          /></div>
        )

      case VIEWS.ADD:
        if (!isEditor) return null
        return (
          <div className="fade-up">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <button onClick={() => setView(VIEWS.HOME)} style={{ background: 'none', border: 'none', color: theme.muted, cursor: 'pointer', fontSize: 20 }}>←</button>
              <div style={{ fontSize: 18, fontWeight: 700, color: theme.gold, fontFamily: 'Inter, sans-serif' }}>
                {prefillEntry ? 'Importar Jurisprudência' : 'Nova Entrada'}
              </div>
            </div>
            <EntradaForm initial={prefillEntry} onSave={handleSave} onCancel={() => { setPrefillEntry(null); setView(VIEWS.HOME) }} loading={saving} entradas={entradas}/>
          </div>
        )

      case VIEWS.EDIT:
        if (!isEditor) return null
        return (
          <div className="fade-up">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <button onClick={() => setView(VIEWS.DETAIL)} style={{ background: 'none', border: 'none', color: theme.muted, cursor: 'pointer', fontSize: 20 }}>←</button>
              <div style={{ fontSize: 18, fontWeight: 700, color: theme.gold, fontFamily: 'Inter, sans-serif' }}>Editar Entrada</div>
            </div>
            <EntradaForm initial={selected} onSave={handleSave} onCancel={() => setView(VIEWS.DETAIL)} loading={saving} entradas={entradas}/>
          </div>
        )

      case VIEWS.DETAIL:
        return selected ? (
          <div className="fade-up">
            <button className="no-print" onClick={() => setView(origemDetalhe || VIEWS.HOME)} style={{ background: 'none', border: 'none', color: theme.muted, cursor: 'pointer', fontSize: 13, marginBottom: 16, fontFamily: "'Inter', sans-serif" }}>{origemDetalhe === VIEWS.BUSCA ? '← Voltar à busca' : '← Voltar à lista'}</button>
            <ErrorBoundary>
              <EntradaDetail
                entry={selected}
                session={session}
                membro={membro}
                todasEntradas={entradas}
                onSelecionarRelacionada={(e) => setSelected(e)}
                modoFoco={modoFoco}
                onAlternarModoFoco={() => setModoFoco(f => !f)}
                onClose={() => setView(origemDetalhe || VIEWS.HOME)}
                onDelete={isAdmin ? handleDelete : null}
                onEdit={isEditor ? () => setView(VIEWS.EDIT) : null}
                onDuplicar={isEditor ? handleDuplicar : null}
                readOnly={!isEditor}
                onStatusChange={(id, novoStatus) => {
                  setEntradas(prev => prev.map(e => e.id === id ? { ...e, status: novoStatus } : e))
                }}
                onAbrirArtigoLegislacao={(codigo, numero) => {
                  setLegislacaoPreFiltro({ codigo, numero })
                  setView(VIEWS.LEG_VIEW)
                }}
                favorito={favoritos.has(selected.id)}
                onAlternarFavorito={alternarFavorito}
                onComparar={(entrada) => { setComparadorPrefilA(entrada); setView(VIEWS.COMPARAR) }}
              />
            </ErrorBoundary>
          </div>
        ) : null

      case VIEWS.BUSCA:
        return (
          <div className="fade-up">
            <ErrorBoundary>
              <BuscaPeca entradas={entradas} podeUsarIA={podeUsarIA} onAbrirEntrada={(e) => { setSelected(e); setOrigemDetalhe(VIEWS.BUSCA); setView(VIEWS.DETAIL) }}/>
            </ErrorBoundary>
          </div>
        )

      default:
        return (
          <div>
            <AcervoTabs theme={theme} ativo="repositorio" onMudar={aba => setView(aba === 'legislacao' ? VIEWS.LEG_VIEW : VIEWS.HOME)} />
            {/* Barra de busca com toggle semântico */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: theme.muted, fontSize: 13, lineHeight: 1 }}>⌕</span>
                <input
                  value={search}
                  onChange={e => handleSearchChange(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && modoSemantico && buscarSemantico()}
                  onFocus={() => setShowHistorico(true)}
                  onBlur={() => setTimeout(() => setShowHistorico(false), 150)}
                  placeholder={modoSemantico ? 'Descreva o que procura em linguagem natural...' : 'Buscar no acervo por tema, tese, tag ou fonte...'}
                  style={{ paddingLeft: 38, paddingRight: modoSemantico ? 100 : 12, background: theme.raised, color: theme.text, borderColor: theme.border }}
                />
                {showHistorico && !search && historicoBusca.length > 0 && (
                  <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20,
                    background: theme.surface, border: `1px solid ${theme.border}`,
                    borderRadius: 8, marginTop: 4, overflow: 'hidden',
                    boxShadow: theme.shadow,
                  }}>
                    <div style={{ padding: '6px 12px', fontSize: 9, color: theme.muted, textTransform: 'uppercase', letterSpacing: 1.5, borderBottom: `1px solid ${theme.border}` }}>
                      Buscas recentes
                    </div>
                    {historicoBusca.map((h, i) => (
                      <div key={i}
                        onMouseDown={() => { handleSearchChange(h); setShowHistorico(false) }}
                        style={{
                          padding: '8px 12px', fontSize: 12, color: theme.text,
                          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                          borderBottom: i < historicoBusca.length - 1 ? `1px solid ${theme.border}22` : 'none',
                        }}
                        onMouseEnter={ev => ev.currentTarget.style.background = theme.raised}
                        onMouseLeave={ev => ev.currentTarget.style.background = 'transparent'}>
                        <span style={{ color: theme.muted, fontSize: 12 }}>⟳</span>
                        {h}
                      </div>
                    ))}
                  </div>
                )}
                {modoSemantico && search.trim() && (
                  <button onClick={buscarSemantico} disabled={buscandoSem}
                    style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', background: buscandoSem ? theme.border : theme.gold, color: buscandoSem ? theme.muted : (theme.isDark ? '#0f0a0b' : '#fff'), border: 'none', borderRadius: 6, padding: '4px 12px', fontSize: 11, fontWeight: 600, cursor: buscandoSem ? 'not-allowed' : 'pointer', fontFamily: 'Inter, sans-serif' }}>
                    {buscandoSem ? '~' : '✦ Buscar'}
                  </button>
                )}
              </div>
              {/* Toggle exata / semântica: só para quem tem a IA liberada (hoje, a administradora) */}
              {podeUsarIA && (
              <button onClick={() => { setModoSemantico(m => !m); setResultadosSem(null); setErroSem('') }}
                title={modoSemantico ? 'Modo: busca semântica (IA); clique para voltar à busca exata' : 'Modo: busca exata; clique para ativar busca semântica por IA'}
                style={{ flexShrink: 0, background: modoSemantico ? theme.gold + '18' : 'transparent', color: modoSemantico ? theme.gold : theme.muted, border: `1px solid ${modoSemantico ? theme.gold + '55' : theme.border}`, borderRadius: 8, padding: '0 16px', height: 40, fontSize: 11, cursor: 'pointer', fontFamily: 'Inter, sans-serif', fontWeight: modoSemantico ? 600 : 400, whiteSpace: 'nowrap' }}>
                {modoSemantico ? 'IA' : 'IA'}
              </button>
              )}
            </div>
            {erroSem && <div style={{ background: theme.toastErr, border: `1px solid ${theme.error}`, borderRadius: 8, padding: '8px 14px', fontSize: 12, color: theme.error, marginBottom: 12 }}>✕ {erroSem}</div>}
            {/* Filtro Linha 1 — Área */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              {[
                { id: 'all', label: 'Todas' },
                ...Object.keys(AREAS).map(a => ({ id: a, label: a })),
              ].map(a => (
                <button key={a.id} onClick={() => setAreaFilter(a.id)} style={{
                  flexShrink: 0,
                  background: areaFilter === a.id ? theme.gold + '18' : 'transparent',
                  color: areaFilter === a.id ? theme.gold : theme.muted,
                  border: `1px solid ${areaFilter === a.id ? theme.gold + '55' : theme.border}`,
                  borderRadius: 20, padding: '5px 16px', fontSize: 12, cursor: 'pointer',
                  fontFamily: 'Inter, sans-serif', fontWeight: areaFilter === a.id ? 600 : 400,
                  transition: 'all .15s',
                }}>
                  {a.label}{' '}
                  <span style={{ opacity: 0.5, fontSize: 10 }}>{a.id === 'all' ? entradas.length : entradas.filter(e => e.area === a.id).length}</span>
                </button>
              ))}
            </div>
            {/* Filtro Linha 2 — Tipo */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
              {[
                { id: 'all',            label: 'Todos os tipos' },
                { id: 'jurisprudência', label: 'Jurisprudência' },
                { id: 'doutrina',       label: 'Doutrina' },
                { id: 'súmula',         label: 'Súmula' },
                { id: 'lei',            label: 'Lei' },
              ].map(f => (
                <button key={f.id} onClick={() => setTipoFilter(f.id)} style={{
                  flexShrink: 0,
                  background: tipoFilter === f.id ? theme.gold + '18' : 'transparent',
                  color: tipoFilter === f.id ? theme.gold : theme.muted,
                  border: `1px solid ${tipoFilter === f.id ? theme.gold + '55' : theme.border}`,
                  borderRadius: 20, padding: '3px 14px', fontSize: 11, cursor: 'pointer',
                  fontFamily: 'Inter, sans-serif', fontWeight: tipoFilter === f.id ? 600 : 400,
                  transition: 'all .15s',
                }}>
                  {f.label}
                </button>
              ))}
            </div>

            {/* Filtro por tag — select compacto */}
            {todasAsTags.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <select
                  value={tagFilter || ''}
                  onChange={ev => setTagFilter(ev.target.value || null)}
                  style={{ width: '100%', background: tagFilter ? theme.gold + '12' : theme.raised, border: `1px solid ${tagFilter ? theme.gold + '55' : theme.border}`, borderRadius: 8, padding: '7px 12px', color: tagFilter ? theme.gold : theme.muted, fontSize: 12, fontFamily: "'Inter', sans-serif", cursor: 'pointer', outline: 'none' }}>
                  <option value=''>Filtrar por tag...</option>
                  {todasAsTags.map(t => (
                    <option key={t} value={t}>#{t}</option>
                  ))}
                </select>
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: theme.muted }}>
                {filteredSemantico !== null
                  ? `${filtered.length} resultado(s) semântico(s) para "${search}"`
                  : `${filtered.length} entrada(s)${tagFilter ? ` com tag #${tagFilter}` : ''}`
                }
              </div>
              {filteredSemantico === null && (
                <select
                  value={ordenacao}
                  onChange={e => setOrdenacao(e.target.value)}
                  style={{ width: 'auto', fontSize: 11, padding: '4px 8px', background: theme.raised, border: `1px solid ${theme.border}`, color: theme.muted }}>
                  <option value="data_desc">Mais recentes</option>
                  <option value="data_asc">Mais antigas</option>
                  <option value="tema_az">Tema A-Z</option>
                  <option value="tema_za">Tema Z-A</option>
                  <option value="fonte">Fonte A-Z</option>
                </select>
              )}
            </div>
            <EntradaList entradas={filtered} onSelect={e => { setSelected(e); setView(VIEWS.DETAIL) }} onImportar={aba => { setImportarAba(aba || 'planilha'); setView(VIEWS.IMPORTAR) }}
              isAdmin={isAdmin}
              favoritos={favoritos}
              onAlternarFavorito={alternarFavorito}
              onDeleteMultiple={isAdmin ? async (ids) => {
                const OWNER = 'foxjessica01@gmail.com'
                if (session?.user?.email !== OWNER) { notify('Sem permissão para esta ação.', 'err'); return }
                const { error } = await supabase.from('entradas').delete().in('id', ids)
                if (error) notify('Erro ao excluir entradas.', 'err')
                else { notify(ids.length + ' entrada(s) removida(s).'); }
              } : null}
              onTornarPublicasMultiple={isAdmin ? async (ids) => {
                const OWNER = 'foxjessica01@gmail.com'
                if (session?.user?.email !== OWNER) { notify('Sem permissão para esta ação.', 'err'); return }
                const { error } = await supabase.from('entradas').update({ publica: true }).in('id', ids)
                if (error) notify('Erro ao marcar entradas como públicas.', 'err')
                else {
                  notify(ids.length + ' entrada(s) marcada(s) como pública(s).')
                  setEntradas(atuais => atuais.map(e => ids.includes(e.id) ? { ...e, publica: true } : e))
                }
              } : null}/>
          </div>
        )
    }
  }

  return (
    <>
    {!online && (
      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 600,
        background: '#3d0012', color: '#e8c98a', textAlign: 'center',
        padding: '6px 12px', fontSize: 12,
        fontFamily: "'Inter', sans-serif",
      }}>
        Sem conexão. Mostrando os últimos dados salvos no aparelho. Favoritos e anotações não sincronizam até a internet voltar.
      </div>
    )}
    {paletaAberta && (
      <CommandPalette
        onFechar={() => setPaletaAberta(false)}
        setView={setView}
        isAdmin={isAdmin}
        isEditor={isEditor}
        setPrefillEntry={setPrefillEntry}
      />
    )}
    {membro && (!membro.tour_visto || tourManual) && (
      <TourGuiado isMobile={isMobile} isEditor={isEditor} onFechar={async () => {
        setTourManual(false)
        if (membro.tour_visto) return
        setMembro(prev => ({ ...prev, tour_visto: true }))
        await supabase.from('membros').update({ tour_visto: true }).eq('user_id', session.user.id)
      }} />
    )}
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: theme.bg }}>
      {!isMobile && !modoFoco && (
        <Sidebar
          theme={theme} view={view} setView={setView}
          setAreaFilter={setAreaFilter} setTipoFilter={setTipoFilter}
          isAdmin={isAdmin} isEditor={isEditor} setPrefillEntry={setPrefillEntry}
          onAbrirTour={() => setTourManual(true)}
        />
      )}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Topbar desktop */}
        {!isMobile && !modoFoco && (
          <div className="no-print" style={{
            height: 76, background: theme.bg, borderBottom: `1px solid ${theme.border}`,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0 28px', gap: 12, flexShrink: 0,
          }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: theme.text, fontFamily: 'Inter, sans-serif', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
              {TITULOS_VIEWS[view] || 'Themis Jur'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            {session ? (
              <>
                {isOwner && entradas.length > 0 && (
                  <button onClick={exportarTesesPlanilha} disabled={exportandoTeses} title="Exportar planilha"
                    style={{ background: theme.btnMutedBg, border: `1px solid ${theme.border}`, borderRadius: 6, padding: '10px 18px', color: exportandoTeses ? theme.muted : theme.text, cursor: exportandoTeses ? 'not-allowed' : 'pointer', fontSize: 13, lineHeight: 1.2, fontWeight: 600, fontFamily: "'Inter', sans-serif", display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Download size={15} strokeWidth={1.75} aria-hidden="true" /> {exportandoTeses ? 'Exportando...' : 'Exportar'}
                  </button>
                )}
                {isAdmin && (
                  <button onClick={() => setConfirmLimpar(true)} title="Limpar repositório"
                    style={{ background: theme.btnMutedBg, border: `1px solid ${theme.border}`, borderRadius: 6, padding: '10px 18px', color: theme.error, cursor: 'pointer', fontSize: 13, lineHeight: 1.2, fontWeight: 600, fontFamily: "'Inter', sans-serif", display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
                <SeletorTema />
                <SinoNotificacoes
                  session={session}
                  onNavegar={v => setView(VIEWS[v.toUpperCase()] || VIEWS.HOME)}
                  onAbrirEntrada={id => { const e = entradas.find(x => x.id === id); if (e) { setSelected(e); setView(VIEWS.DETAIL) } }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {membro?.avatar_url ? (
                    <img src={membro.avatar_url} alt="avatar"
                      style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover', border: '1px solid #a9812e' }} />
                  ) : (
                    <div style={{ width: 30, height: 30, borderRadius: '50%', background: '#7a1128', border: '1px solid #a9812e', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <span style={{ color: '#f2e9d8', fontSize: 12, fontWeight: 600, fontFamily: 'Inter, sans-serif' }}>
                        {(membro?.nome || session.user.email || 'JF').slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div>
                    <div style={{ fontSize: 13, color: theme.text, fontFamily: 'Inter, sans-serif', lineHeight: 1.2 }}>
                      {membro?.nome || session.user.email?.split('@')[0] || ''}
                    </div>
                    {role && (
                      <div style={{ fontSize: 9, color: ROLE_COR[role], textTransform: 'uppercase', letterSpacing: 1 }}>
                        {ROLE_LABEL[role]}
                      </div>
                    )}
                  </div>
                </div>
                <button onClick={() => { logoutManualRef.current = true; supabase.auth.signOut() }} title="Sair"
                  style={{ background: theme.btnMutedBg, border: `1px solid ${theme.border}`, borderRadius: 6, padding: '10px 18px', color: theme.text, cursor: 'pointer', fontSize: 13, lineHeight: 1.2, fontWeight: 600, fontFamily: 'Inter, sans-serif', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <LogOut size={15} strokeWidth={1.75} aria-hidden="true" /> Sair
                </button>
              </>
            ) : (
              <button onClick={() => setShowLogin(true)} style={{
                background: theme.gold, color: '#fff', border: 'none',
                borderRadius: 6, padding: '10px 18px', fontSize: 13, lineHeight: 1.2, fontWeight: 600,
                cursor: 'pointer', fontFamily: 'Inter, sans-serif',
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <Lock size={13} /> Acesso Interno
              </button>
            )}
            </div>
          </div>
        )}
        {isMobile && !modoFoco && (
          <MobileHeader
            theme={theme} role={role} session={session} membro={membro} setShowLogin={setShowLogin}
            setAreaFilter={setAreaFilter} setTipoFilter={setTipoFilter} setView={setView}
            entradas={entradas} setSelected={setSelected}
            onSair={() => { logoutManualRef.current = true; supabase.auth.signOut() }}
          />
        )}
        <div style={{ flex: 1, overflowY: 'auto', padding: isMobile ? '16px 16px 80px' : 28 }}>
          {renderContent()}
        </div>
        {isMobile && !modoFoco && (
          <MobileNav
            theme={theme} view={view} setView={setView}
            maisAberto={maisAberto} setMaisAberto={setMaisAberto}
            isEditor={isEditor} isAdmin={isAdmin} session={session}
            entradas={entradas} isOwner={isOwner} exportarTesesPlanilha={exportarTesesPlanilha}
            onAbrirTour={() => setTourManual(true)}
          />
        )}
      </div>

      <InstalarApp />
      <AtualizacaoApp />

      {toast && (
        <div style={{ position: 'fixed', bottom: isMobile ? 80 : 24, right: 16, background: toast.type === 'err' ? theme.toastErr : theme.toastOk, border: `1px solid ${toast.type === 'err' ? theme.error : theme.success}`, borderRadius: 8, padding: '10px 16px', color: theme.text, fontSize: 13, boxShadow: theme.shadow, zIndex: 100, maxWidth: 320 }}>
          {toast.type === 'err' ? '✕ ' : '✓ '}{toast.msg}
        </div>
      )}

      {/* Modal — Limpar todo o repositório */}
      {confirmLimpar && (
        <div style={{ position: 'fixed', inset: 0, background: '#00000099', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ background: theme.surface, border: '1px solid #5a1f1f', borderRadius: 14, padding: 32, maxWidth: 380, width: '100%', textAlign: 'center', boxShadow: '0 16px 48px #000000cc' }}>
            <div style={{ marginBottom: 14, color: theme.penal, display: 'flex', justifyContent: 'center' }}><AlertTriangle size={32} /></div>
            <div style={{ fontSize: 17, fontWeight: 700, color: theme.text, fontFamily: 'Inter, sans-serif', marginBottom: 10 }}>
              Limpar todo o repositório?
            </div>
            <div style={{ fontSize: 12, color: theme.muted, marginBottom: 24, lineHeight: 1.7 }}>
              Esta ação remove <span style={{ color: theme.penal, fontWeight: 700 }}>{entradas.length} entrada(s)</span> permanentemente do banco de dados. Exporte um backup antes se necessário.
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button onClick={() => setConfirmLimpar(false)}
                style={{ background: theme.btnMutedBg, border: `1px solid ${theme.border}`, color: theme.text, borderRadius: 6, padding: '10px 18px', cursor: 'pointer', fontSize: 13, lineHeight: 1.2, fontWeight: 600, fontFamily: "'Inter', sans-serif" }}>
                Cancelar
              </button>
              <button onClick={limparTodoRepositorio} disabled={limpandoRepo}
                style={{ background: (mode === 'dark' ? '#2a0f10' : '#fff0f0'), border: `1px solid ${theme.penal}`, color: theme.penal, borderRadius: 6, padding: '10px 18px', cursor: limpandoRepo ? 'not-allowed' : 'pointer', fontSize: 13, lineHeight: 1.2, fontWeight: 600, fontFamily: "'Inter', sans-serif" }}>
                {limpandoRepo ? 'Limpando...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  )
}
