import { Component, Inject, PLATFORM_ID } from '@angular/core'
import { CommonModule, isPlatformBrowser } from '@angular/common'
import { RouterLink } from '@angular/router'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { CapitalizeFirstPipe } from '../../pips/capitalize-first.pipe'
import { RevealDirective } from '../../directives/reveal.directive'

interface DayLiturgy {
  title: string
  dayMass: string
  gospel: string
  firstReading: string
  secondReading: string | null
  season: string | null
  seasonColor: string
  precept: boolean
}

interface Practice {
  numeral: string
  title: string
  description: string
  icon: string
  route?: string
  href?: string
}

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
  standalone: true,
  imports: [CommonModule, RouterLink, RevealDirective],
  providers: [RequestService]
})
export class HomeComponent {
  constructor(
    private request: RequestService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  private capitalize: CapitalizeFirstPipe = new CapitalizeFirstPipe()

  allLoaded: boolean = false
  today: string = ''

  dayLiturgy: DayLiturgy | null = null
  latestPosts: any[] = []

  practices: Practice[] = [
    {
      numeral: 'I',
      title: 'Lectio Divina',
      description: 'Leia, medite e reze a Palavra de Deus de cada dia.',
      icon: '/img/bible.png',
      route: '/lectio-divina'
    },
    {
      numeral: 'II',
      title: 'Calendário Litúrgico',
      description: 'Solenidades, festas, memórias e dias de preceito.',
      icon: '/img/calendar.png',
      route: '/ano-liturgico'
    },
    {
      numeral: 'III',
      title: 'Liturgia das Horas',
      description: 'Santifique o dia com a oração oficial da Igreja.',
      icon: '/img/clock.png',
      route: '/liturgia-das-horas'
    },
    {
      numeral: 'IV',
      title: 'Missal',
      description: 'Acompanhe as orações e as partes da Santa Missa.',
      icon: '/img/missal.png',
      route: '/missal'
    },
    {
      numeral: 'V',
      title: 'Exame de Consciência',
      description: 'Prepare-se bem para o sacramento da Confissão.',
      icon: '/img/conscience.png',
      route: '/exame-de-consciencia'
    },
    {
      numeral: 'VI',
      title: 'Santo Terço',
      description: 'Contemple os mistérios de Cristo com Nossa Senhora.',
      icon: '/img/rosary.png',
      href: 'https://terco.adoremus.com.br'
    }
  ]

  async ngAfterViewInit(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    this.getLatestPosts()

    try {
      await this.getDayLiturgy()
    } catch {
      this.dayLiturgy = null
    } finally {
      this.today = this.capitalize.transform(
        new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
      )
      this.allLoaded = true
    }
  }

  async getDayLiturgy(): Promise<void> {
    const [result, dayMass] = await Promise.all([
      this.request.getFresh('/liturgia/evangelho?locale=br'),
      this.request.getFresh('/liturgia/calendario/hoje')
    ])

    const day = dayMass.dados
    const isFeast = day.tipo === 'festa' || day.tipo === 'memória'
    // Em dia de semana a descrição é só a data, que já aparece ao lado
    const isWeekday = day.tipo === 'dia de semana'

    this.dayLiturgy = {
      title: result.dados.liturgia || day.descricao,
      dayMass: isWeekday ? '' : (day.descricao && isFeast ? this.capitalize.transform(day.tipo) + ' de ' + day.descricao : day.descricao),
      gospel: result.dados.evangelho,
      firstReading: result.dados.primeira_leitura,
      secondReading: result.dados.segunda_leitura,
      season: day.tempo || null,
      seasonColor: this.getSeasonColor(day.tempo),
      precept: !!day.preceito
    }
  }

  async getLatestPosts(): Promise<void> {
    try {
      const result = await this.request.get('/blog/postagens?page=1')
      this.latestPosts = (result.dados || []).slice(0, 3)
    } catch {
      this.latestPosts = []
    }
  }

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Cor do tempo litúrgico (não considera a cor própria de festas e memórias)
  private getSeasonColor(season: string | null | undefined): string {
    const name = (season || '').toLowerCase()

    if (name.includes('advento') || name.includes('quaresma')) return '#8a5fb0'
    if (name.includes('natal') || name.includes('pasc') || name.includes('pásc')) return '#efe6c6'
    if (name.includes('comum')) return '#5c9a69'

    return '#c8a951'
  }
}
