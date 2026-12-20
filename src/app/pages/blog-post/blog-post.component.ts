import { Component, HostListener, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core'
import { CommonModule, isPlatformBrowser } from '@angular/common'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { DomSanitizer, SafeHtml, Title } from '@angular/platform-browser'
import { Subscription } from 'rxjs'
import { RequestService } from '../../services/requisicao/requisicao.service'

@Component({
  selector: 'app-blog-post',
  standalone: true,
  imports: [CommonModule, RouterLink],
  providers: [RequestService],
  templateUrl: './blog-post.component.html',
  styleUrl: './blog-post.component.scss'
})
export class BlogPostComponent implements OnInit, OnDestroy {
  loadedAll = false
  post: any = null
  safePostHtml: SafeHtml | null = null

  categoryName = ''
  readingMinutes = 0
  progress = 0
  copied = false

  fontStep = 1
  readonly fontSizes = ['1rem', '1.12rem', '1.26rem', '1.42rem']

  private subscription?: Subscription
  private copiedTimer?: ReturnType<typeof setTimeout>

  constructor(
    private route: ActivatedRoute,
    private request: RequestService,
    private sanitizer: DomSanitizer,
    private title: Title,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  // Barra de progresso da leitura no topo da página
  @HostListener('window:scroll')
  onScroll(): void {
    const total = document.documentElement.scrollHeight - window.innerHeight
    this.progress = total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0
  }

  ngOnInit(): void {
    this.subscription = this.route.paramMap.subscribe(async params => {
      const slug = params.get('slug')
      if (slug) {
        await this.loadPost(slug)
      }
    })
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe()
    clearTimeout(this.copiedTimer)
    this.title.setTitle('Adoremus')
  }

  async loadPost(slug: string): Promise<void> {
    this.loadedAll = false
    this.safePostHtml = null

    try {
      const resp = await this.request.get(`/blog/postagens/${slug}`)
      this.post = resp?.dados || null
    } catch (error) {
      console.error('Error fetching blog post:', error)
      this.post = null
    }

    if (this.post?.titulo) {
      this.title.setTitle(`${this.post.titulo} - Adoremus`)
    }

    // O texto é montado no navegador (a limpeza do HTML precisa do DOMParser)
    if (this.post?.conteudo && isPlatformBrowser(this.platformId)) {
      let cleanHtml = this.post.conteudo
      cleanHtml = cleanHtml.replace(/&nbsp;/g, ' ')
      cleanHtml = cleanHtml.replace(/<p><\/p>/g, '<p><br></p>')
      const sanitized = this.sanitizeHtml(cleanHtml)
      this.safePostHtml = this.sanitizer.bypassSecurityTrustHtml(sanitized)
      this.readingMinutes = this.estimateReadingMinutes(sanitized)
    }

    this.loadedAll = true

    if (this.post?.categoria) {
      this.loadCategoryName(this.post.categoria)
    }
  }

  changeFont(step: number): void {
    this.fontStep = Math.min(this.fontSizes.length - 1, Math.max(0, this.fontStep + step))
  }

  async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(window.location.href)
      this.copied = true
      clearTimeout(this.copiedTimer)
      this.copiedTimer = setTimeout(() => this.copied = false, 2500)
    } catch (error) {
      console.error('Error copying link:', error)
    }
  }

  private async loadCategoryName(categoryId: number): Promise<void> {
    try {
      const result = await this.request.get('/blog/categorias')
      const category = (result.dados || []).find((item: any) => item.id_categoria === categoryId)
      this.categoryName = category?.nome_categoria || ''
    } catch {
      this.categoryName = ''
    }
  }

  // Cerca de 200 palavras por minuto
  private estimateReadingMinutes(html: string): number {
    const words = html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length
    return Math.max(1, Math.round(words / 200))
  }

  sanitizeHtml(rawHtml: string): string {
    const parser = new DOMParser()
    const doc = parser.parseFromString(rawHtml, 'text/html')
    const allowedTags = [
      'P', 'BR', 'STRONG', 'EM', 'B', 'I', 'U', 'S',
      'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
      'UL', 'OL', 'LI', 'BLOCKQUOTE',
      'A', 'IMG', 'PRE', 'CODE',
      'SPAN', 'DIV'
    ]

    const elements = doc.body.querySelectorAll('*') as NodeListOf<HTMLElement>
    elements.forEach(el => {
      if (!allowedTags.includes(el.tagName)) {
        el.remove()
        return
      }

      const attrs = Array.from(el.attributes)
      for (const attr of attrs) {
        const name = attr.name.toLowerCase()
        const value = attr.value.toLowerCase()

        if (name.startsWith('on') || name === 'style') {
          el.removeAttribute(attr.name)
          continue
        }

        if (name === 'href') {
          if (value.startsWith('javascript:')) {
            el.removeAttribute(attr.name)
          }
          continue
        }

        if (name === 'src') {
          const isValid =
            value.startsWith('http://') ||
            value.startsWith('https://') ||
            value.startsWith('data:image/')
          if (!isValid) {
            el.removeAttribute(attr.name)
          }
          continue
        }
      }
    })

    return doc.body.innerHTML
  }
}
