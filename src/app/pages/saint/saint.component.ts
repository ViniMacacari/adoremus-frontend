import { Component, OnDestroy, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { Subscription } from 'rxjs'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { SeoService } from '../../services/seo/seo.service'

interface Saint {
  id?: number
  name?: string
  surname?: string
  country?: string
  birth?: string
  martyr?: boolean
  about?: string
  history?: string
}

@Component({
  selector: 'app-saint',
  standalone: true,
  imports: [CommonModule, RouterLink],
  providers: [RequestService],
  templateUrl: './saint.component.html',
  styleUrl: './saint.component.scss'
})
export class SaintComponent implements OnInit, OnDestroy {
  saint: Saint | null = null
  loadedAll: boolean = false
  failed: boolean = false
  urlPublic: string = ''

  // A imagem do santo pode não existir: nesse caso entra o emblema no lugar
  imageFailed: boolean = false

  private subscription?: Subscription

  constructor(
    private route: ActivatedRoute,
    private request: RequestService,
    private seo: SeoService
  ) {
    this.urlPublic = this.request.getPublic()
  }

  ngOnInit(): void {
    this.subscription = this.route.paramMap.subscribe(params => {
      this.load(Number(params.get('id') ?? 0))
    })
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe()
  }

  async load(id: number): Promise<void> {
    this.loadedAll = false
    this.imageFailed = false

    try {
      this.saint = await this.searchSaint(id)
      this.failed = false
    } catch (error: any) {
      console.error(error)
      this.saint = null
      this.failed = true
    }

    if (this.saint?.name) {
      this.seo.definir({
        titulo: this.saint.name,
        descricao: (this.saint.about || this.saint.surname || 'Vida e história do santo.').slice(0, 300),
        caminho: '/santo/' + id
      })
    }

    this.loadedAll = true
  }

  async searchSaint(id: number): Promise<Saint | null> {
    const result = await this.request.get('/pessoas/santos?id=' + id)
    const data = result?.dados?.[0]

    if (!data) {
      return null
    }

    return {
      id: data.id,
      name: data.nome,
      surname: data.conhecido_como,
      country: data.nacionalidade,
      birth: data.nascimento,
      martyr: data.martir,
      about: this.cleanText(data.origem),
      history: this.cleanText(data.historia)
    }
  }

  private cleanText(text: string | null | undefined): string {
    return (text || '').replace(/\r/g, '').trim()
  }
}
