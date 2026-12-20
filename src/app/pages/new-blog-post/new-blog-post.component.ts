import { Component, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { QuillModule } from 'ngx-quill'
import { LocalRequestService } from '../../services/local-request/local-request.service'
import { RequestService } from '../../services/requisicao/requisicao.service'

@Component({
  selector: 'app-new-blog-post',
  standalone: true,
  imports: [CommonModule, FormsModule, QuillModule],
  providers: [RequestService],
  templateUrl: './new-blog-post.component.html',
  styleUrl: './new-blog-post.component.scss'
})
export class NewBlogPostComponent implements OnInit {
  subtitle: string = ''
  title: string = ''
  author: string = ''
  category: string = '1'
  content: string = ''
  loading: boolean = false
  success: boolean = false
  errorMessage: string = ''

  // Categorias existentes, para escolher pelo nome em vez de digitar o número
  categories: any[] = []

  constructor(
    private request: LocalRequestService,
    private publicRequest: RequestService
  ) { }

  get canSubmit(): boolean {
    return !this.loading && !!this.title.trim() && !!this.author.trim() && !!this.category && !!this.content
  }

  async ngOnInit(): Promise<void> {
    try {
      const result = await this.publicRequest.get('/blog/categorias')
      this.categories = result.dados || []
    } catch {
      // Sem a lista, o campo volta a ser o número da categoria
      this.categories = []
    }
  }

  async submit(): Promise<void> {
    if (!this.canSubmit) {
      return
    }

    this.loading = true
    this.success = false
    this.errorMessage = ''

    try {
      await this.request.post('/blog/novo', {
        subtitulo: this.subtitle,
        titulo: this.title,
        autor: this.author,
        categoria: Number(this.category),
        conteudo: this.content
      })
      this.success = true
      this.title = ''
      this.subtitle = ''
      this.content = ''
    } catch (err: any) {
      this.errorMessage = this.describe(err)
    }

    this.loading = false
  }

  private describe(err: any): string {
    return typeof err === 'string' && err !== 'undefined' ? err : (err?.message || 'não foi possível falar com o servidor.')
  }
}
