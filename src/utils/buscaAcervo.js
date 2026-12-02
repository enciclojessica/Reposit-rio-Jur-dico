// Busca no acervo sem IA: roda no navegador, sobre as entradas que o usuário já
// carregou (a RLS do Supabase já filtrou o que ele pode ver). Ignora acento,
// maiúscula, plural e gênero ("negativacao indevida" acha "Negativação indevida",
// "danos morais" acha "dano moral") e aceita a descrição da peça em frase livre.
// Substitui a busca do banco (buscar_entradas_fts), que exigia todas as palavras
// e o acento exato, e a busca semântica por IA para os usuários.

const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'e', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas',
  'um', 'uma', 'uns', 'umas', 'ao', 'aos', 'por', 'pelo', 'pela', 'pelos', 'pelas', 'para', 'pra',
  'com', 'sem', 'que', 'se', 'ou', 'sua', 'seu', 'suas', 'seus', 'entre', 'sobre', 'como', 'mais',
  'quando', 'qual', 'quais', 'ser', 'sao', 'foi', 'tem', 'ha', 'ja', 'nao', 'me', 'meu', 'minha',
  'art', 'arts', 'artigo', 'artigos', 'n', 'no', 'nº', 'lei', 'caso', 'acao', 'peca',
])

// Minúsculas, sem acento, sem pontuação; "1.521" vira "1521".
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/(\d)\.(?=\d)/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Raiz simples do português: tira plural e a vogal final de gênero, para que
// "danos morais", "dano moral", "indevido" e "indevida" se encontrem.
export function raiz(palavra) {
  let p = palavra
  if (!p || /^\d+$/.test(p)) return p
  if (p.length > 4) {
    if (p.endsWith('coes')) p = p.slice(0, -4) + 'cao'
    else if (p.endsWith('oes') || p.endsWith('aes')) p = p.slice(0, -3) + 'ao'
    else if (p.endsWith('ais')) p = p.slice(0, -3) + 'al'
    else if (p.endsWith('eis')) p = p.slice(0, -3) + 'el'
    else if (p.endsWith('ois')) p = p.slice(0, -3) + 'ol'
    else if (p.endsWith('ns')) p = p.slice(0, -2) + 'm'
    else if (p.endsWith('res') || p.endsWith('zes')) p = p.slice(0, -2)
    else if (p.endsWith('s')) p = p.slice(0, -1)
  }
  if (p.length > 4 && /[aeo]$/.test(p)) p = p.slice(0, -1)
  return p
}

export function termosDaConsulta(consulta) {
  const vistos = new Set()
  for (const palavra of normalizar(consulta).split(' ')) {
    if (!palavra || STOPWORDS.has(palavra)) continue
    if (palavra.length < 2 && !/^\d$/.test(palavra)) continue
    vistos.add(raiz(palavra))
  }
  return [...vistos]
}

// Peso de cada campo: achar a palavra no tema vale mais que achar no texto da tese.
const PESOS = {
  tema: 6, tags: 4, tese_assunto: 4, referencia: 3, fonte: 3,
  ratio_decidendi: 1, fundamentacao_legal: 1, precedente_sumula: 1, aplicacao_pratica: 1,
  area: 1, tipo: 1,
}

function raizesDoTexto(texto) {
  const set = new Set()
  for (const palavra of normalizar(texto).split(' ')) if (palavra) set.add(raiz(palavra))
  return set
}

// O índice de cada entrada é montado uma vez e guardado enquanto o objeto existir.
const cacheIndice = new WeakMap()

function indiceDaEntrada(e) {
  if (cacheIndice.has(e)) return cacheIndice.get(e)
  const teses = Array.isArray(e.teses) ? e.teses.filter(t => t && typeof t === 'object') : []
  const juntar = campo => teses.map(t => t[campo]).filter(Boolean).join(' ')
  const textos = {
    tema: e.tema, fonte: e.fonte, referencia: e.referencia, area: e.area, tipo: e.tipo,
    tags: (e.tags || []).join(' '),
    tese_assunto: juntar('tese_assunto'),
    ratio_decidendi: juntar('ratio_decidendi'),
    fundamentacao_legal: juntar('fundamentacao_legal'),
    precedente_sumula: juntar('precedente_sumula'),
    aplicacao_pratica: juntar('aplicacao_pratica'),
  }
  const indice = {
    campos: Object.entries(textos).map(([campo, texto]) => ({ peso: PESOS[campo], raizes: raizesDoTexto(texto) })),
    temaNormalizado: normalizar(e.tema),
    assuntosNormalizados: normalizar(textos.tese_assunto),
  }
  cacheIndice.set(e, indice)
  return indice
}

// O termo casa com a palavra se a raiz for igual ou se for o começo dela
// ("indeniz" acha "indenizacao"); números só casam inteiros ("186" não acha "1860").
function casa(termo, raizes) {
  if (raizes.has(termo)) return true
  if (/^\d+$/.test(termo) || termo.length < 3) return false
  for (const r of raizes) if (r.startsWith(termo)) return true
  return false
}

function pontuar(e, termos, fraseNormalizada) {
  const indice = indiceDaEntrada(e)
  let encontrados = 0
  let pontos = 0
  for (const termo of termos) {
    let pontosTermo = 0
    for (const { peso, raizes } of indice.campos) if (casa(termo, raizes)) pontosTermo += peso
    if (pontosTermo > 0) { encontrados++; pontos += pontosTermo }
  }
  if (encontrados > 1 && fraseNormalizada) {
    if (indice.temaNormalizado.includes(fraseNormalizada)) pontos += 10
    else if (indice.assuntosNormalizados.includes(fraseNormalizada)) pontos += 5
  }
  return { encontrados, pontos }
}

// Filtro do Acervo: a entrada precisa ter todas as palavras digitadas.
export function correspondeABusca(entrada, consulta) {
  const termos = termosDaConsulta(consulta)
  if (!termos.length) return true
  return pontuar(entrada, termos, '').encontrados === termos.length
}

// Busca para Peça: devolve as entradas mais próximas, da mais à menos relevante.
// Com várias palavras, prefere as entradas que têm pelo menos duas delas; se
// nenhuma tiver, mostra as que têm uma.
export function buscarNoAcervo(entradas, consulta, { limite = 20 } = {}) {
  const termos = termosDaConsulta(consulta)
  if (!termos.length || !Array.isArray(entradas)) return []
  const frase = normalizar(consulta)
  const pontuadas = []
  for (const e of entradas) {
    if (!e) continue
    const { encontrados, pontos } = pontuar(e, termos, frase)
    if (encontrados > 0) pontuadas.push({ e, encontrados, pontos })
  }
  const minimo = Math.min(termos.length, 2)
  const fortes = pontuadas.filter(p => p.encontrados >= minimo)
  const escolhidas = fortes.length ? fortes : pontuadas
  escolhidas.sort((a, b) =>
    b.encontrados - a.encontrados ||
    b.pontos - a.pontos ||
    (a.e.tema || '').localeCompare(b.e.tema || '', 'pt-BR'))
  return escolhidas.slice(0, limite).map(p => p.e)
}
