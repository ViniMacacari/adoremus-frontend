import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, Inject, OnDestroy, PLATFORM_ID, QueryList, ViewChildren } from '@angular/core'
import { CommonModule, isPlatformBrowser } from '@angular/common'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { runViewTransition } from '../../utils/view-transition'

interface Line {
  // "℟." ou "℣." quando a linha começa com resposta ou versículo
  marker: string
  text: string
}

interface Block {
  id: number
  nome: string
  short: string
  pt: Line[]
  la: Line[]
}

// Uma parte da Missa. Quando há alternativas (as Orações Eucarísticas), "options" tem mais de um bloco.
interface Section {
  key: string
  title: string
  options: Block[]
  selected: number
}

type MissalView = 'ambos' | 'pt' | 'la'

const EUCHARISTIC_PRAYER = /^Oração Eucarística\s+(.+)$/i

@Component({
  selector: 'app-missal',
  standalone: true,
  imports: [CommonModule],
  providers: [RequestService],
  templateUrl: './missal.component.html',
  styleUrl: './missal.component.scss'
})
export class MissalComponent implements AfterViewInit, OnDestroy {
  allLoaded: boolean = false
  failed: boolean = false
  sections: Section[] = []
  activeKey: string = ''

  view: MissalView = 'ambos'
  fontStep: number = 1
  readonly fontSizes = ['1rem', '1.12rem', '1.26rem', '1.42rem']
  readonly skeletons = Array.from({ length: 4 })

  @ViewChildren('sectionEl') sectionEls!: QueryList<ElementRef<HTMLElement>>

  private observer?: IntersectionObserver

  constructor(
    private request: RequestService,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  ngAfterViewInit(): void {
    // No celular as duas colunas não cabem lado a lado
    if (isPlatformBrowser(this.platformId) && window.innerWidth < 768) {
      this.view = 'pt'
    }

    setTimeout(() => {
      this.loadMissalInfo()
    })
  }

  ngOnDestroy(): void {
    this.observer?.disconnect()
  }

  async loadMissalInfo(): Promise<void> {
    try {
      const result = await this.request.get('/missal/ordinario')
      this.sections = this.buildSections(result.dados || [])
      this.activeKey = this.sections[0]?.key || ''
      this.failed = false
    } catch (error: any) {
      console.error(error)
      this.failed = true
    }

    this.allLoaded = true

    // Espera as seções existirem na tela para acompanhar a rolagem
    setTimeout(() => this.watchSections())
  }

  setView(view: MissalView): void {
    if (view !== this.view) {
      runViewTransition(() => this.view = view, this.cdr)
    }
  }

  selectOption(section: Section, index: number): void {
    if (section.selected !== index) {
      runViewTransition(() => section.selected = index, this.cdr)
    }
  }

  changeFont(step: number): void {
    this.fontStep = Math.min(this.fontSizes.length - 1, Math.max(0, this.fontStep + step))
  }

  goTo(section: Section, event: Event): void {
    event.preventDefault()
    this.activeKey = section.key
    document.getElementById(section.key)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  private buildSections(blocks: any[]): Section[] {
    const sections: Section[] = []

    for (const raw of blocks) {
      const match = EUCHARISTIC_PRAYER.exec(raw.nome || '')
      const block: Block = {
        id: raw.id,
        nome: raw.nome,
        short: match ? match[1] : raw.nome,
        pt: this.toLines(raw.texto_pt),
        la: this.toLines(raw.texto_latim)
      }

      // As Orações Eucarísticas são alternativas: ficam juntas, com um seletor
      const last = sections[sections.length - 1]
      if (match && last?.key === 'oracao-eucaristica') {
        last.options.push(block)
        continue
      }

      sections.push({
        key: match ? 'oracao-eucaristica' : 'parte-' + raw.id,
        title: match ? 'Oração Eucarística' : raw.nome,
        options: [block],
        selected: 0
      })
    }

    return sections
  }

  private toLines(text: string | null | undefined): Line[] {
    return (text || '').trim().split(/\r?\n/).map(line => {
      const match = /^([℟℣]\.?)\s*(.*)$/.exec(line.trim())
      return match ? { marker: match[1], text: match[2] } : { marker: '', text: line.trim() }
    })
  }

  // Destaca no índice a parte que está na tela
  private watchSections(): void {
    if (!isPlatformBrowser(this.platformId) || typeof IntersectionObserver === 'undefined') {
      return
    }

    this.observer?.disconnect()
    this.observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]

      if (visible && visible.target.id !== this.activeKey) {
        this.activeKey = visible.target.id
        this.cdr.detectChanges()
        this.showActiveInIndex()
      }
    }, { rootMargin: '-90px 0px -65% 0px' })

    this.sectionEls.forEach(section => this.observer!.observe(section.nativeElement))
  }

  // No celular o índice é uma faixa horizontal: mantém o item ativo à vista
  private showActiveInIndex(): void {
    const index = document.querySelector<HTMLElement>('.index__list')
    const link = index?.querySelector<HTMLElement>('.index__link--active')

    if (index && link && index.scrollWidth > index.clientWidth) {
      index.scrollTo({ left: link.offsetLeft - index.clientWidth / 2 + link.offsetWidth / 2, behavior: 'smooth' })
    }
  }
}
