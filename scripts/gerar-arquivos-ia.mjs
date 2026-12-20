// Gera, antes do build, os arquivos que deixam o site legível para buscadores e assistentes de IA:
//
//   public/robots.txt      libera a leitura e aponta o sitemap
//   public/sitemap.xml     todas as páginas, incluindo cada artigo do blog
//   public/llms.txt        resumo do site em texto, com links e como ler o conteúdo pela API
//   public/llms-full.txt   todos os artigos do blog em texto puro, num arquivo só
//   routes.txt             endereços dos artigos, para o Angular gerar o HTML de cada um no build
//
// Roda sozinho antes de "npm run build". Se a API não responder, mantém os arquivos que já existem
// e o build continua.

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'https://www.adoremus.com.br'
const API = process.env.ADOREMUS_API || 'https://api.adoremus.com.br'

const PAGINAS = [
  ['/', 'Início', 'Liturgia do dia, práticas de oração e os artigos mais recentes.'],
  ['/ano-liturgico', 'Calendário Litúrgico', 'Calendário litúrgico do Brasil (CNBB): celebrações, tempos e dias de preceito.'],
  ['/lectio-divina', 'Lectio Divina', 'Evangelho do dia com uma reflexão.'],
  ['/liturgia-das-horas', 'Liturgia das Horas', 'Ofício de Leituras, Laudes, horas médias, Vésperas e Completas, em português e latim.'],
  ['/missal', 'Missal Romano', 'Ordinário da Missa (Rito Ordinário), em português e latim.'],
  ['/oracoes', 'Orações', 'Orações centrais da fé católica, em português e latim.'],
  ['/exame-de-consciencia', 'Exame de Consciência', 'Perguntas pelos dez mandamentos, para preparar a Confissão.'],
  ['/santos', 'Santos', 'Lista de santos, com a vida de cada um.'],
  ['/blog', 'Blog', 'Artigos de doutrina, liturgia e vida cristã.'],
  ['/api', 'API', 'Apresentação da API pública e gratuita.'],
  ['/api/documentacao', 'Documentação da API', 'Todas as rotas da API, com parâmetros e exemplos.'],
  ['/sobre', 'Sobre', 'O que é o Adoremus e quem o mantém.'],
  ['/mais', 'Mais opções', 'Atalhos para todas as seções.']
]

async function buscar(caminho) {
  const resposta = await fetch(API + caminho, { headers: { Accept: 'application/json' } })
  if (!resposta.ok) throw new Error(`${caminho}: ${resposta.status}`)
  return resposta.json()
}

async function buscarArtigos() {
  const artigos = []
  let pagina = 1
  let total = 1

  do {
    const lista = await buscar(`/blog/postagens?page=${pagina}`)
    total = lista.totalPaginas || 1
    for (const item of lista.dados || []) {
      const completo = await buscar(`/blog/postagens/${item.slug}`)
      artigos.push({ ...item, ...(completo.dados || {}) })
    }
    pagina++
  } while (pagina <= total)

  return artigos
}

// HTML do editor -> texto simples, no estilo Markdown
function htmlParaTexto(html) {
  return (html || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, (m, t) => `\n\n### ${t}\n\n`)
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (m, t) => `\n\n> ${t}\n\n`)
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (m, t) => `\n- ${t}`)
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (m, href, t) => `${t} (${href})`)
    .replace(/<\/(p|div|ol|ul)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const dia = data => (data || '').slice(0, 10)
const xml = texto => String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;')

function gerar(artigos) {
  const hoje = new Date().toISOString().slice(0, 10)

  writeFileSync(join(RAIZ, 'public/robots.txt'), `# Todo o site pode ser lido, por buscadores e por assistentes de IA.
User-agent: *
Allow: /

# Formulários internos de cadastro
Disallow: /novo-post
Disallow: /novo-oficio
Disallow: /nova-lectio

Sitemap: ${SITE}/sitemap.xml

# Resumo do site em texto, para assistentes de IA: ${SITE}/llms.txt
`)

  const urls = [
    ...PAGINAS.map(([caminho]) => `  <url><loc>${SITE}${caminho === '/' ? '' : caminho}</loc><lastmod>${hoje}</lastmod></url>`),
    ...artigos.map(artigo => `  <url><loc>${SITE}/blog/${xml(artigo.slug)}</loc><lastmod>${dia(artigo.data_postagem) || hoje}</lastmod></url>`)
  ]
  writeFileSync(join(RAIZ, 'public/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`)

  writeFileSync(join(RAIZ, 'public/llms.txt'), `# Adoremus

> Site católico em português, fiel ao Magistério da Igreja: liturgia diária, calendário litúrgico do Brasil (CNBB), Liturgia das Horas, missal, orações em português e latim, santos e artigos de doutrina. Gratuito, sem anúncios, mantido por um leigo (Vinícius Macacari).

Este arquivo foi gerado em ${hoje}. As páginas do site são HTML estático; os dados que mudam todo dia (liturgia, horas, lectio) são carregados da API pública, que pode ser lida diretamente.

## Páginas

${PAGINAS.map(([caminho, nome, descricao]) => `- [${nome}](${SITE}${caminho === '/' ? '' : caminho}): ${descricao}`).join('\n')}

## Artigos do blog

Texto completo de todos os artigos, num arquivo só: ${SITE}/llms-full.txt

${artigos.map(artigo => `- [${artigo.titulo}](${SITE}/blog/${artigo.slug}) (${dia(artigo.data_postagem)}): ${artigo.subtitulo || ''}`).join('\n') || '- (lista indisponível no momento; use a API abaixo)'}

## Conteúdo sempre atualizado pela API

A API é pública, só de leitura, responde JSON e não exige cadastro (limite: 100 requisições por minuto por IP). Documentação: ${SITE}/api/documentacao

- Liturgia de hoje: ${API}/liturgia/calendario/hoje
- Leituras e Evangelho do dia: ${API}/liturgia/evangelho?locale=br
- Calendário de um mês: ${API}/liturgia/calendario/{ano}/{mes}
- Liturgia das Horas de um dia: ${API}/liturgia/das-horas/{ano}/{mes}/{dia}?lang=pt_BR
- Orações (português e latim): ${API}/oracoes/todas
- Ordinário da Missa: ${API}/missal/ordinario
- Mistérios do Rosário: ${API}/rosario/misterios
- Santos (paginado; filtro por nome): ${API}/pessoas/santos?pagina=1
- Lista de artigos do blog (paginada): ${API}/blog/postagens?page=1
- Um artigo do blog, com o texto completo em HTML no campo "conteudo": ${API}/blog/postagens/{slug}

## Outros sites do projeto

- [Santo Terço](https://terco.adoremus.com.br): Terço Mariano, Rosário, Terço da Misericórdia e Terço do Amor.
`)

  writeFileSync(join(RAIZ, 'public/llms-full.txt'), `# Adoremus - artigos do blog (texto completo)

Gerado em ${hoje}. Fonte: ${SITE}/blog

${artigos.map(artigo => `
================================================================================

# ${artigo.titulo}

${artigo.subtitulo ? artigo.subtitulo + '\n\n' : ''}Autor: ${artigo.autor || 'Adoremus'}
Data: ${dia(artigo.data_postagem)}
Endereço: ${SITE}/blog/${artigo.slug}

${htmlParaTexto(artigo.conteudo)}
`).join('\n')}`)

  writeFileSync(join(RAIZ, 'routes.txt'), artigos.map(artigo => `/blog/${artigo.slug}`).join('\n') + '\n')
}

try {
  const artigos = await buscarArtigos()
  gerar(artigos)
  console.log(`[arquivos para IA] gerados com ${artigos.length} artigos do blog.`)
} catch (erro) {
  console.warn(`[arquivos para IA] não foi possível falar com a API (${erro.message}); mantendo os arquivos existentes.`)
}
