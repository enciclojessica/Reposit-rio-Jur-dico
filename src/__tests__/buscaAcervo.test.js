import { describe, it, expect } from 'vitest'
import { normalizar, raiz, termosDaConsulta, buscarNoAcervo, correspondeABusca } from '../utils/buscaAcervo'

const acervo = [
  {
    id: 'neg', area: 'Cível', tipo: 'jurisprudência', tema: 'Negativação indevida: dano moral presumido',
    fonte: 'STJ', referencia: 'REsp 1.059.663', tags: ['consumidor'],
    teses: [{ tese_assunto: 'Inscrição indevida em cadastro de inadimplentes', ratio_decidendi: 'O dano moral é in re ipsa.' }],
  },
  {
    id: 'pix', area: 'Cível', tipo: 'jurisprudência', tema: 'Fraude bancária: responsabilidade objetiva do banco',
    fonte: 'STJ', referencia: 'Súmula 479', tags: ['golpe do pix', 'consumidor'],
    teses: [{ tese_assunto: 'Fortuito interno nas fraudes praticadas por terceiros', fundamentacao_legal: 'CDC, art. 14' }],
  },
  {
    id: 'prev', area: 'Penal', tipo: 'jurisprudência', tema: 'Prisão preventiva: fundamentação concreta',
    fonte: 'STF', referencia: 'HC 123', tags: [],
    teses: [{ tese_assunto: 'Gravidade abstrata não justifica a prisão', fundamentacao_legal: 'CPP, art. 312' }],
  },
  {
    id: 'usu', area: 'Cível', tipo: 'lei', tema: 'Usucapião extraordinária',
    fonte: 'Código Civil', referencia: 'CC, art. 1.238', tags: ['posse'],
    teses: [{ tese_assunto: 'Posse por quinze anos sem justo título' }],
  },
]

describe('normalizar e raiz', () => {
  it('tira acento, maiúscula e pontuação, e junta números com ponto', () => {
    expect(normalizar('Negativação INDEVIDA, art. 1.238!')).toBe('negativacao indevida art 1238')
  })
  it('plural e gênero viram a mesma raiz', () => {
    expect(raiz('morais')).toBe(raiz('moral'))
    expect(raiz('danos')).toBe(raiz('dano'))
    expect(raiz('indevida')).toBe(raiz('indevido'))
    expect(raiz('negativacoes')).toBe(raiz('negativacao'))
    expect(raiz('186')).toBe('186')
  })
  it('descarta palavras vazias da consulta', () => {
    expect(termosDaConsulta('responsabilidade civil do banco por fraude')).toEqual(
      ['responsabilidad', 'civil', 'banc', 'fraud'],
    )
  })
})

describe('buscarNoAcervo (Busca para Peça)', () => {
  it('acha sem acento', () => {
    expect(buscarNoAcervo(acervo, 'negativacao indevida').map(e => e.id)).toEqual(['neg'])
    expect(buscarNoAcervo(acervo, 'usucapiao').map(e => e.id)).toEqual(['usu'])
  })
  it('acha com plural diferente do cadastrado', () => {
    expect(buscarNoAcervo(acervo, 'danos morais')[0].id).toBe('neg')
  })
  it('aceita a descrição da peça em frase livre e ordena pela relevância', () => {
    const r = buscarNoAcervo(acervo, 'cliente caiu no golpe do pix, quero responsabilizar o banco pela fraude')
    expect(r[0].id).toBe('pix')
    expect(r.map(e => e.id)).not.toContain('prev')
  })
  it('acha pelo número do artigo e da súmula', () => {
    expect(buscarNoAcervo(acervo, 'art. 312').map(e => e.id)).toEqual(['prev'])
    expect(buscarNoAcervo(acervo, 'súmula 479')[0].id).toBe('pix')
    expect(buscarNoAcervo(acervo, 'art. 1.238').map(e => e.id)).toEqual(['usu'])
  })
  it('começo de palavra também encontra', () => {
    expect(buscarNoAcervo(acervo, 'preventi').map(e => e.id)).toEqual(['prev'])
  })
  it('sem resultado ou consulta vazia devolve lista vazia', () => {
    expect(buscarNoAcervo(acervo, 'alimentos gravídicos')).toEqual([])
    expect(buscarNoAcervo(acervo, '   ')).toEqual([])
    expect(buscarNoAcervo(acervo, 'de da do')).toEqual([])
  })
  it('respeita o limite', () => {
    expect(buscarNoAcervo(acervo, 'consumidor', { limite: 1 })).toHaveLength(1)
  })
})

describe('correspondeABusca (barra do Acervo)', () => {
  it('exige todas as palavras, sem ligar para acento', () => {
    expect(correspondeABusca(acervo[0], 'dano moral negativacao')).toBe(true)
    expect(correspondeABusca(acervo[0], 'dano moral banco')).toBe(false)
  })
  it('consulta só com palavras vazias não filtra nada', () => {
    expect(correspondeABusca(acervo[2], 'de')).toBe(true)
  })
})
