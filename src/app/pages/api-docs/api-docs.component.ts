import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { HttpClient } from '@angular/common/http'
import { RouterLink } from '@angular/router'
import { firstValueFrom } from 'rxjs'
import { environment } from '../../../environments/environment'
import { runViewTransition } from '../../utils/view-transition'

// A documentação é lida direto do repositório do backend: ao alterar o arquivo lá, esta tela muda sozinha.
const DOCS_URL = 'https://raw.githubusercontent.com/ViniMacacari/adoremus-backend/main/docs/api.json'
const DOCS_PAGE = 'https://github.com/ViniMacacari/adoremus-backend/blob/main/docs/api.json'
const MAX_LINES = 40

// Um trecho de texto: normal ou em formato de código (entre crases na documentação)
interface Trecho {
  texto: string
  codigo: boolean
}

interface Parametro {
  nome: string
  onde: 'caminho' | 'consulta'
  exemplo: string
  descricao: Trecho[]
}

interface Rota {
  id: string
  nome: string
  metodo: string
  // Caminho como está na documentação, por exemplo /liturgia/calendario/:year
  caminho: string
  // Endereço completo de exemplo, com as variáveis preenchidas
  exemplo: string
  descricao: Trecho[][]
  parametros: Parametro[]

  resposta: string
  cortada: boolean
  enviando: boolean
  falhou: boolean
  copiado: boolean
}

interface Grupo {
  id: string
  nome: string
  descricao: Trecho[][]
  rotas: Rota[]
}

interface Variavel {
  chave: string
  valor: string
  descricao: Trecho[]
}

@Component({
  selector: 'app-api-docs',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './api-docs.component.html',
  styleUrl: './api-docs.component.scss'
})
export class ApiDocsComponent implements OnInit, OnDestroy {
  readonly docsPage = DOCS_PAGE
  readonly skeletons = Array.from({ length: 4 })

  carregando = true
  falhou = false

  nome = ''
  descricao: Trecho[][] = []
  baseUrl = 'https://api.adoremus.com.br'
  variaveis: Variavel[] = []
  grupos: Grupo[] = []
  totalRotas = 0
  ativo = ''

  private valores: Record<string, string> = {}
  private observador?: IntersectionObserver
  private temporizadores: ReturnType<typeof setTimeout>[] = []

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) { }

  async ngOnInit(): Promise<void> {
    try {
      const colecao = await firstValueFrom(this.http.get<any>(DOCS_URL))
      this.montar(colecao)
    } catch (erro) {
      console.error('Error fetching API docs:', erro)
      this.falhou = true
    }

    this.carregando = false

    // Espera as seções existirem na tela para acompanhar a rolagem
    this.temporizadores.push(setTimeout(() => this.observar(), 100))
  }

  ngOnDestroy(): void {
    this.observador?.disconnect()
    this.temporizadores.forEach(clearTimeout)
  }

  irPara(id: string, evento: Event): void {
    evento.preventDefault()
    this.ativo = id
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async enviar(rota: Rota): Promise<void> {
    rota.enviando = true

    let texto = ''
    let falhou = false

    try {
      // No ng serve a chamada vai para a API local, como no resto do site
      const url = rota.exemplo.replace(this.baseUrl, environment.apiUrl)
      texto = JSON.stringify(await firstValueFrom(this.http.get(url)), null, 2)
    } catch (erro) {
      console.error('Error running API example:', erro)
      falhou = true
    }

    const linhas = texto.split('\n')

    runViewTransition(() => {
      rota.cortada = linhas.length > MAX_LINES
      rota.resposta = linhas.slice(0, MAX_LINES).join('\n')
      rota.falhou = falhou
      rota.enviando = false
    }, this.cdr)
  }

  fecharResposta(rota: Rota): void {
    runViewTransition(() => {
      rota.resposta = ''
      rota.falhou = false
      rota.cortada = false
    }, this.cdr)
  }

  async copiar(rota: Rota): Promise<void> {
    try {
      await navigator.clipboard.writeText(rota.exemplo)
      rota.copiado = true
      this.temporizadores.push(setTimeout(() => rota.copiado = false, 2500))
    } catch (erro) {
      console.error('Error copying URL:', erro)
    }
  }

  // ---------- Leitura da coleção (formato Postman v2.1) ----------

  private montar(colecao: any): void {
    this.nome = colecao?.info?.name || 'Adoremus API'
    this.descricao = this.paragrafos(colecao?.info?.description)

    this.valores = {}
    this.variaveis = (colecao?.variable || []).map((variavel: any) => {
      this.valores[variavel.key] = String(variavel.value ?? '')
      return { chave: variavel.key, valor: String(variavel.value ?? ''), descricao: this.trechos(variavel.description) }
    })
    this.baseUrl = this.valores['baseUrl'] || this.baseUrl

    this.grupos = []
    this.lerItens(colecao?.item || [], null)
    this.totalRotas = this.grupos.reduce((total, grupo) => total + grupo.rotas.length, 0)
    this.ativo = this.grupos[0]?.id || ''
  }

  // Pastas viram grupos; requisições soltas na raiz entram num grupo "Geral"
  private lerItens(itens: any[], grupo: Grupo | null): void {
    for (const item of itens) {
      if (Array.isArray(item.item)) {
        const novo: Grupo = {
          id: 'grupo-' + this.slug(item.name),
          nome: item.name,
          descricao: this.paragrafos(item.description),
          rotas: []
        }
        this.grupos.push(novo)
        this.lerItens(item.item, novo)
      } else if (item.request) {
        let destino = grupo

        if (!destino) {
          destino = this.grupos.find(existente => existente.id === 'grupo-geral') || null
          if (!destino) {
            destino = { id: 'grupo-geral', nome: 'Geral', descricao: [], rotas: [] }
            this.grupos.push(destino)
          }
        }

        destino.rotas.push(this.lerRota(item, destino))
      }
    }
  }

  private lerRota(item: any, grupo: Grupo): Rota {
    const requisicao = item.request
    const url = typeof requisicao.url === 'string' ? { raw: requisicao.url } : (requisicao.url || {})
    const bruto: string = url.raw || ''

    const parametros: Parametro[] = [
      ...(url.variable || []).map((variavel: any) => ({
        nome: variavel.key,
        onde: 'caminho' as const,
        exemplo: this.preencher(String(variavel.value ?? '')),
        descricao: this.trechos(variavel.description)
      })),
      ...(url.query || []).map((consulta: any) => ({
        nome: consulta.key,
        onde: 'consulta' as const,
        exemplo: this.preencher(String(consulta.value ?? '')),
        descricao: this.trechos(consulta.description)
      }))
    ]

    // Exemplo: variáveis da coleção ({{x}}) e do caminho (:x) trocadas pelos valores
    let exemplo = this.preencher(bruto)
    for (const variavel of url.variable || []) {
      exemplo = exemplo.replace(new RegExp(':' + variavel.key + '(?![\\w])'), this.preencher(String(variavel.value ?? '')))
    }

    return {
      id: grupo.id + '-' + this.slug(item.name),
      nome: item.name,
      metodo: requisicao.method || 'GET',
      caminho: bruto.replace('{{baseUrl}}', '').split('?')[0] || '/',
      exemplo,
      descricao: this.paragrafos(requisicao.description),
      parametros,
      resposta: '',
      cortada: false,
      enviando: false,
      falhou: false,
      copiado: false
    }
  }

  // Troca {{variavel}} pelo valor definido na coleção
  private preencher(texto: string): string {
    return texto.replace(/\{\{(\w+)\}\}/g, (original, chave) => this.valores[chave] ?? original)
  }

  // Descrição em parágrafos, cada um dividido em trechos de texto e de código
  private paragrafos(texto: any): Trecho[][] {
    const conteudo = typeof texto === 'string' ? texto : (texto?.content || '')
    return conteudo.split(/\n\s*\n/).map((paragrafo: string) => this.trechos(paragrafo)).filter((trechos: Trecho[]) => trechos.length)
  }

  private trechos(texto: any): Trecho[] {
    const conteudo: string = typeof texto === 'string' ? texto : (texto?.content || '')
    return conteudo.trim().split('`')
      .map((parte, indice) => ({ texto: parte, codigo: indice % 2 === 1 }))
      .filter(trecho => trecho.texto)
  }

  private slug(texto: string): string {
    return (texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  }

  // Destaca no índice o grupo que está na tela
  private observar(): void {
    if (typeof IntersectionObserver === 'undefined' || typeof document === 'undefined') {
      return
    }

    this.observador?.disconnect()
    this.observador = new IntersectionObserver(entradas => {
      const visivel = entradas
        .filter(entrada => entrada.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]

      if (visivel && visivel.target.id !== this.ativo) {
        this.ativo = visivel.target.id
        this.cdr.detectChanges()
      }
    }, { rootMargin: '-90px 0px -65% 0px' })

    for (const grupo of this.grupos) {
      const elemento = document.getElementById(grupo.id)
      if (elemento) this.observador.observe(elemento)
    }
  }
}
