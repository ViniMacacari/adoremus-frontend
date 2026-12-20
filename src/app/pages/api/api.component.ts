import { ChangeDetectorRef, Component, OnDestroy } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { RevealDirective } from '../../directives/reveal.directive'
import { runViewTransition } from '../../utils/view-transition'

interface Example {
  label: string
  path: string
  description: string
}

const PUBLIC_URL = 'https://api.adoremus.com.br'
const MAX_LINES = 40

@Component({
  selector: 'app-api',
  standalone: true,
  imports: [CommonModule, RouterLink, RevealDirective],
  providers: [RequestService],
  templateUrl: './api.component.html',
  styleUrl: './api.component.scss'
})
export class ApiComponent implements OnDestroy {
  readonly docsUrl = 'https://documenter.getpostman.com/view/30598906/2sB3BGFp48'

  // Exemplos reais: são as mesmas chamadas que este site faz
  readonly examples: Example[] = [
    { label: 'Liturgia de hoje', path: '/liturgia/calendario/hoje', description: 'O dia litúrgico de hoje: celebração, tempo e se é dia de preceito.' },
    { label: 'Evangelho do dia', path: '/liturgia/evangelho?locale=br', description: 'As referências das leituras e do Evangelho do dia.' },
    { label: 'Orações', path: '/oracoes/todas?pagina=1', description: 'As orações em português e em latim, paginadas.' },
    { label: 'Missal', path: '/missal/ordinario', description: 'As partes do Ordinário da Missa, em português e em latim.' }
  ]

  selected: Example = this.examples[0]
  response = ''
  truncated = false
  running = false
  failed = false
  copied = false

  private requestId = 0
  private copiedTimer?: ReturnType<typeof setTimeout>

  constructor(
    private request: RequestService,
    private cdr: ChangeDetectorRef
  ) { }

  get url(): string {
    return PUBLIC_URL + this.selected.path
  }

  ngOnDestroy(): void {
    clearTimeout(this.copiedTimer)
  }

  select(example: Example): void {
    if (example === this.selected) {
      return
    }

    this.requestId++
    runViewTransition(() => {
      this.selected = example
      this.response = ''
      this.truncated = false
      this.failed = false
      this.running = false
    }, this.cdr)
  }

  async run(): Promise<void> {
    const id = ++this.requestId
    this.running = true

    let text = ''
    let failed = false

    try {
      const result = await this.request.get(this.selected.path)
      text = JSON.stringify(result, null, 2)
    } catch (error) {
      console.error('Error running API example:', error)
      failed = true
    }

    // Se a pessoa já trocou de exemplo enquanto este carregava, descarta
    if (id !== this.requestId) {
      return
    }

    const lines = text.split('\n')

    runViewTransition(() => {
      this.truncated = lines.length > MAX_LINES
      this.response = lines.slice(0, MAX_LINES).join('\n')
      this.failed = failed
      this.running = false
    }, this.cdr)
  }

  async copyUrl(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.url)
      this.copied = true
      clearTimeout(this.copiedTimer)
      this.copiedTimer = setTimeout(() => this.copied = false, 2500)
    } catch (error) {
      console.error('Error copying URL:', error)
    }
  }
}
