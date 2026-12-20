import { ChangeDetectorRef, Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core'
import { CommonModule, isPlatformBrowser } from '@angular/common'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { Subscription } from 'rxjs'
import { RequestService } from '../../services/requisicao/requisicao.service'

interface Prayer {
  id: number
  nome: string
  versos: string[]
  versosLatim: string[]
  preview: string
  busca: string
}

type PrayerView = 'ambos' | 'pt' | 'la'

@Component({
  selector: 'app-prayers',
  standalone: true,
  imports: [CommonModule, RouterLink],
  providers: [RequestService],
  templateUrl: './prayers.component.html',
  styleUrl: './prayers.component.scss'
})
export class PrayersComponent implements OnInit, OnDestroy {
  prayers: Prayer[] = []
  filteredPrayers: Prayer[] = []
  allLoaded: boolean = false
  // Depois da primeira exibição, quem anima a entrada dos cartões é a transição do filtro
  settled: boolean = false
  failed: boolean = false
  search: string = ''

  selectedPrayer: Prayer | null = null
  previousPrayer: Prayer | null = null
  nextPrayer: Prayer | null = null

  view: PrayerView = 'ambos'
  fontStep: number = 1
  readonly fontSizes = ['1rem', '1.15rem', '1.32rem', '1.5rem']
  readonly skeletons = Array.from({ length: 9 })

  private selectedId: number | null = null
  private subscription?: Subscription

  constructor(
    private request: RequestService,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  async ngOnInit(): Promise<void> {
    // No celular as duas colunas não cabem lado a lado
    if (isPlatformBrowser(this.platformId) && window.innerWidth < 768) {
      this.view = 'pt'
    }

    // A oração aberta fica na URL (?oracao=id): o botão voltar funciona e o link pode ser compartilhado
    this.subscription = this.route.queryParamMap.subscribe(params => {
      const id = Number(params.get('oracao')) || null
      // Entre uma oração e outra a página muda de altura: anima. Entre lista e oração, não.
      const betweenPrayers = !!this.selectedPrayer && !!id

      this.selectedId = id
      if (betweenPrayers) {
        this.transition(() => this.updateSelection())
      } else {
        this.updateSelection()
      }
    })

    await this.getPrayers()
    this.allLoaded = true

    if (isPlatformBrowser(this.platformId)) {
      setTimeout(() => this.settled = true, 1400)
    }
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe()
  }

  async getPrayers(): Promise<void> {
    try {
      const result = await this.request.getPaginated('/oracoes/todas')
      this.prayers = result
        .sort((a, b) => a.id - b.id)
        .map(prayer => {
          const versos = this.toVerses(prayer.oracao)
          return {
            id: prayer.id,
            nome: prayer.nome,
            versos,
            versosLatim: this.toVerses(prayer.oracao_latim),
            preview: versos[0] || '',
            busca: this.normalize(prayer.nome)
          }
        })
      this.failed = false
    } catch (error) {
      console.error('Error fetching prayers:', error)
      this.failed = true
    }

    this.applyFilter()
    this.updateSelection()
  }

  onSearch(value: string): void {
    this.settled = true
    this.transition(() => {
      this.search = value
      this.applyFilter()
    })
  }

  setView(view: PrayerView): void {
    if (view !== this.view) {
      this.transition(() => this.view = view)
    }
  }

  trackById(index: number, prayer: Prayer): number {
    return prayer.id
  }

  /**
   * Aplica uma mudança de layout com animação (View Transitions): os elementos com
   * view-transition-name deslizam e mudam de tamanho até a nova posição em vez de pular.
   * Onde o navegador não tem suporte, a mudança é aplicada direto.
   */
  private transition(update: () => void): void {
    const doc = isPlatformBrowser(this.platformId) ? (document as any) : null

    if (!doc?.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      update()
      return
    }

    doc.startViewTransition(() => {
      update()
      this.cdr.detectChanges()
    })
  }

  clearSearch(): void {
    this.onSearch('')
  }

  changeFont(step: number): void {
    this.fontStep = Math.min(this.fontSizes.length - 1, Math.max(0, this.fontStep + step))
  }

  private applyFilter(): void {
    const term = this.normalize(this.search.trim())
    this.filteredPrayers = term ? this.prayers.filter(prayer => prayer.busca.includes(term)) : this.prayers
  }

  private updateSelection(): void {
    const index = this.selectedId ? this.prayers.findIndex(prayer => prayer.id === this.selectedId) : -1

    this.selectedPrayer = index >= 0 ? this.prayers[index] : null
    this.previousPrayer = index > 0 ? this.prayers[index - 1] : null
    this.nextPrayer = index >= 0 && index < this.prayers.length - 1 ? this.prayers[index + 1] : null

    if (isPlatformBrowser(this.platformId)) {
      window.scrollTo({ top: 0 })
    }
  }

  // Separa a oração em versos (uma linha em branco vira um verso vazio, que marca a estrofe)
  private toVerses(text: string | null | undefined): string[] {
    return (text || '').trim().split(/\r?\n/).map(line => line.trim())
  }

  // Minúsculas e sem acentos, para a busca
  private normalize(text: string): string {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  }
}
