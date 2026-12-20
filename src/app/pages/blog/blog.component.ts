import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { Subscription } from 'rxjs'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { runViewTransition } from '../../utils/view-transition'

@Component({
  selector: 'app-blog',
  standalone: true,
  imports: [CommonModule, RouterLink],
  providers: [RequestService],
  templateUrl: './blog.component.html',
  styleUrl: './blog.component.scss'
})
export class BlogComponent implements OnInit, OnDestroy {
  allLoaded = false
  loading = false
  failed = false

  categories: any[] = []
  categoryNames: Record<number, string> = {}
  posts: any[] = []

  currentPage: number = 1
  totalPages: number = 1
  pagesToShow: number[] = []
  searchTerm: string = ''
  selectedCategoryId: number | null = null

  readonly skeletons = Array.from({ length: 4 })

  private subscription?: Subscription
  private searchTimer?: ReturnType<typeof setTimeout>
  private requestId = 0

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private request: RequestService,
    private cdr: ChangeDetectorRef
  ) { }

  get hasFilters(): boolean {
    return !!this.searchTerm || this.selectedCategoryId !== null
  }

  // O primeiro artigo ganha destaque só na primeira página e sem filtros
  get featuredFirst(): boolean {
    return this.currentPage === 1 && !this.hasFilters
  }

  ngOnInit(): void {
    this.getCategories()

    // Página, categoria e busca ficam na URL: o botão voltar e os links compartilhados funcionam
    this.subscription = this.route.queryParamMap.subscribe(params => {
      this.currentPage = Math.max(1, Number(params.get('pagina')) || 1)
      this.selectedCategoryId = Number(params.get('categoria')) || null
      this.searchTerm = params.get('busca') || ''
      this.getLastPosts()
    })
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe()
    clearTimeout(this.searchTimer)
  }

  async getCategories(): Promise<void> {
    try {
      const result = await this.request.get('/blog/categorias')
      this.categories = result.dados || []
      this.categoryNames = {}
      for (const category of this.categories) {
        this.categoryNames[category.id_categoria] = category.nome_categoria
      }
    } catch (error) {
      console.error('Error fetching blog categories:', error)
    }
  }

  async getLastPosts(): Promise<void> {
    const id = ++this.requestId
    this.loading = true

    const params: string[] = [`page=${this.currentPage}`]
    if (this.selectedCategoryId !== null) params.push(`categoria=${encodeURIComponent(this.selectedCategoryId)}`)
    if (this.searchTerm) params.push(`titulo=${encodeURIComponent(this.searchTerm)}`)

    try {
      const result = await this.request.get(`/blog/postagens?${params.join('&')}`)

      // Se a pessoa já mudou o filtro enquanto este carregava, descarta
      if (id !== this.requestId) {
        return
      }

      this.apply(() => {
        this.posts = result.dados || []
        this.totalPages = result.totalPaginas || 1
        this.updatePagesToShow()
        this.failed = false
        this.loading = false
      })
    } catch (error) {
      if (id !== this.requestId) {
        return
      }

      console.error('Error fetching blog posts:', error)
      this.apply(() => {
        this.posts = []
        this.totalPages = 1
        this.updatePagesToShow()
        this.failed = true
        this.loading = false
      })
    }

    this.allLoaded = true
  }

  filterByCategory(categoryId: number | null): void {
    this.navigate({ categoria: categoryId === this.selectedCategoryId ? null : categoryId, pagina: null })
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

  clearFilters(): void {
    this.navigate({ busca: null, categoria: null, pagina: null })
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages && page !== this.currentPage) {
      this.navigate({ pagina: page === 1 ? null : page })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  updatePagesToShow(): void {
    const delta = 2
    const range: number[] = []
    for (let i = Math.max(1, this.currentPage - delta); i <= Math.min(this.totalPages, this.currentPage + delta); i++) {
      range.push(i)
    }
    this.pagesToShow = range
  }

  trackBySlug(index: number, post: any): string {
    return post.slug
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge' })
  }

  // Na primeira carga não há o que animar; depois, a lista muda de altura com animação
  private apply(update: () => void): void {
    if (!this.allLoaded) {
      update()
    } else {
      runViewTransition(update, this.cdr)
    }
  }
}
