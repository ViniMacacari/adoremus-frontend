import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { Subscription } from 'rxjs'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { runViewTransition } from '../../utils/view-transition'

interface SaintItem {
  id: number
  name: string
  surname: string
  country: string
  martyr: boolean
}

@Component({
  selector: 'app-saints',
  standalone: true,
  imports: [CommonModule, RouterLink],
  providers: [RequestService],
  templateUrl: './saints.component.html',
  styleUrl: './saints.component.scss'
})
export class SaintsComponent implements OnInit, OnDestroy {
  allLoaded = false
  loading = false
  failed = false

  saints: SaintItem[] = []
  currentPage = 1
  totalPages = 1
  pagesToShow: number[] = []
  searchTerm = ''

  readonly skeletons = Array.from({ length: 12 })

  private subscription?: Subscription
  private searchTimer?: ReturnType<typeof setTimeout>
  private requestId = 0

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private request: RequestService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    // Página e busca ficam na URL: o botão voltar e os links compartilhados funcionam
    this.subscription = this.route.queryParamMap.subscribe(params => {
      this.currentPage = Math.max(1, Number(params.get('pagina')) || 1)
      this.searchTerm = params.get('busca') || ''
      this.getSaints()
    })
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe()
    clearTimeout(this.searchTimer)
  }

  async getSaints(): Promise<void> {
    const id = ++this.requestId
    this.loading = true

    const params: string[] = [`pagina=${this.currentPage}`]
    if (this.searchTerm) params.push(`nome=${encodeURIComponent(this.searchTerm)}`)

    try {
      const result = await this.request.get(`/pessoas/santos?${params.join('&')}`)

      // Se a pessoa já mudou a busca enquanto esta carregava, descarta
      if (id !== this.requestId) {
        return
      }

      this.apply(() => {
        this.saints = (result.dados || []).map((data: any) => ({
          id: data.id,
          name: data.nome,
          surname: data.conhecido_como || '',
          country: data.nacionalidade || '',
          martyr: !!data.martir
        }))
        this.totalPages = result.totalPaginas || 1
        this.updatePagesToShow()
        this.failed = false
        this.loading = false
      })
    } catch (error) {
      if (id !== this.requestId) {
        return
      }

      console.error('Error fetching saints:', error)
      this.apply(() => {
        this.saints = []
        this.totalPages = 1
        this.updatePagesToShow()
        this.failed = true
        this.loading = false
      })
    }

    this.allLoaded = true
  }

  // Busca enquanto digita (com uma pequena espera) ou na hora, com Enter
  onSearchInput(value: string, immediate: boolean = false): void {
    clearTimeout(this.searchTimer)
    this.searchTimer = setTimeout(() => {
      if (value.trim() !== this.searchTerm) {
        this.navigate({ busca: value.trim() || null, pagina: null })
      }
    }, immediate ? 0 : 400)
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages && page !== this.currentPage) {
      this.navigate({ pagina: page === 1 ? null : page })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  trackById(index: number, saint: SaintItem): number {
    return saint.id
  }

  private updatePagesToShow(): void {
    const delta = 2
    const range: number[] = []
    for (let i = Math.max(1, this.currentPage - delta); i <= Math.min(this.totalPages, this.currentPage + delta); i++) {
      range.push(i)
    }
    this.pagesToShow = range
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge' })
  }

  // Na primeira carga não há o que animar; depois, a lista muda com animação
  private apply(update: () => void): void {
    if (!this.allLoaded) {
      update()
    } else {
      runViewTransition(update, this.cdr)
    }
  }
}
