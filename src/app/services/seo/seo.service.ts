import { Inject, Injectable } from '@angular/core'
import { DOCUMENT } from '@angular/common'
import { Meta, Title } from '@angular/platform-browser'

export interface PaginaSeo {
  titulo: string
  descricao: string
  // Caminho da página, começando com "/"
  caminho: string
  tipo?: 'website' | 'article'
  // Dados estruturados (schema.org) da página, se houver
  dadosEstruturados?: Record<string, unknown> | null
}

const SITE = 'https://www.adoremus.com.br'
const ID_DADOS = 'dados-estruturados'

/**
 * Título, descrição, endereço canônico e dados estruturados de cada página.
 * Como as páginas são geradas no build, tudo isso já sai no HTML que buscadores e IAs leem.
 */
@Injectable({
  providedIn: 'root'
})
export class SeoService {
  constructor(
    private title: Title,
    private meta: Meta,
    @Inject(DOCUMENT) private document: Document
  ) { }

  definir(pagina: PaginaSeo): void {
    const titulo = pagina.titulo === 'Adoremus' ? pagina.titulo : `${pagina.titulo} - Adoremus`
    const url = SITE + pagina.caminho

    this.title.setTitle(titulo)
    this.meta.updateTag({ name: 'description', content: pagina.descricao })
    this.meta.updateTag({ property: 'og:title', content: titulo })
    this.meta.updateTag({ property: 'og:description', content: pagina.descricao })
    this.meta.updateTag({ property: 'og:type', content: pagina.tipo || 'website' })
    this.meta.updateTag({ property: 'og:url', content: url })
    this.meta.updateTag({ name: 'twitter:title', content: titulo })
    this.meta.updateTag({ name: 'twitter:description', content: pagina.descricao })

    this.definirCanonico(url)
    this.definirDadosEstruturados(pagina.dadosEstruturados || null)
  }

  private definirCanonico(url: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')

    if (!link) {
      link = this.document.createElement('link')
      link.setAttribute('rel', 'canonical')
      this.document.head.appendChild(link)
    }

    link.setAttribute('href', url)
  }

  private definirDadosEstruturados(dados: Record<string, unknown> | null): void {
    this.document.getElementById(ID_DADOS)?.remove()

    if (!dados) {
      return
    }

    const script = this.document.createElement('script')
    script.id = ID_DADOS
    script.type = 'application/ld+json'
    // "<" escapado para o texto do JSON nunca fechar a tag script
    script.textContent = JSON.stringify(dados).replace(/</g, '\\u003c')
    this.document.head.appendChild(script)
  }
}
