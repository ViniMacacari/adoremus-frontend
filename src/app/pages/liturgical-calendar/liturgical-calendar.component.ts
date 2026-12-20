import { ChangeDetectorRef, Component, Inject, OnInit, PLATFORM_ID } from '@angular/core'
import { CommonModule, isPlatformBrowser } from '@angular/common'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { runViewTransition } from '../../utils/view-transition'

type Rank = 'solenidade' | 'festa' | 'memoria' | 'domingo' | 'feria'

interface CalendarDay {
  data: string
  dia: number
  descricao: string
  tempo: string
  preceito: boolean
  diaSemana: string
  rank: Rank
  rankLabel: string
  seasonColor: string
  isToday: boolean
}

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

const RANKS: Record<string, { rank: Rank, label: string }> = {
  'solenidade': { rank: 'solenidade', label: 'Solenidade' },
  'festa': { rank: 'festa', label: 'Festa' },
  'memória': { rank: 'memoria', label: 'Memória' },
  'domingo': { rank: 'domingo', label: 'Domingo' },
  'dia de semana': { rank: 'feria', label: 'Dia de semana' }
}

@Component({
  selector: 'app-liturgical-calendar',
  standalone: true,
  imports: [CommonModule],
  providers: [RequestService],
  templateUrl: './liturgical-calendar.component.html',
  styleUrl: './liturgical-calendar.component.scss'
})
export class LiturgicalCalendarComponent implements OnInit {
  readonly weekdays = [
    { short: 'Dom', letter: 'D' }, { short: 'Seg', letter: 'S' }, { short: 'Ter', letter: 'T' },
    { short: 'Qua', letter: 'Q' }, { short: 'Qui', letter: 'Q' }, { short: 'Sex', letter: 'S' }, { short: 'Sáb', letter: 'S' }
  ]
  readonly legend = [
    { label: 'Advento e Quaresma', color: '#8a5fb0' },
    { label: 'Natal e Páscoa', color: '#efe6c6' },
    { label: 'Tempo Comum', color: '#5c9a69' },
    { label: 'Tríduo Pascal', color: '#c8a951' }
  ]
  readonly skeletons = Array.from({ length: 35 })

  allLoaded: boolean = false
  loading: boolean = false
  failed: boolean = false

  currentMonth: number
  currentYear: number

  // Mês e ano que estão de fato na tela (só mudam quando os dados chegam)
  shownMonthName: string = ''
  shownYear: number

  cells: (CalendarDay | null)[] = []
  highlights: CalendarDay[] = []
  selectedDay: CalendarDay | null = null

  private todayIso: string
  private requestId = 0

  constructor(
    private request: RequestService,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    const today = new Date()
    this.currentMonth = today.getMonth() + 1
    this.currentYear = today.getFullYear()
    this.shownYear = this.currentYear
    this.shownMonthName = MONTHS[this.currentMonth - 1]
    this.todayIso = this.toIso(today.getFullYear(), today.getMonth() + 1, today.getDate())
  }

  get isCurrentMonth(): boolean {
    return this.todayIso.startsWith(this.toIso(this.currentYear, this.currentMonth, 1).slice(0, 7))
  }

  async ngOnInit(): Promise<void> {
    await this.getLiturgy('')
    this.allLoaded = true
  }

  previousMonth(): void {
    this.goTo(this.currentMonth === 1 ? this.currentYear - 1 : this.currentYear, this.currentMonth === 1 ? 12 : this.currentMonth - 1, 'prev')
  }

  nextMonth(): void {
    this.goTo(this.currentMonth === 12 ? this.currentYear + 1 : this.currentYear, this.currentMonth === 12 ? 1 : this.currentMonth + 1, 'next')
  }

  previousYear(): void {
    this.goTo(this.currentYear - 1, this.currentMonth, 'prev')
  }

  nextYear(): void {
    this.goTo(this.currentYear + 1, this.currentMonth, 'next')
  }

  goToToday(): void {
    const today = new Date()
    const year = today.getFullYear()
    const month = today.getMonth() + 1
    const before = year < this.currentYear || (year === this.currentYear && month < this.currentMonth)

    this.goTo(year, month, before ? 'prev' : 'next')
  }

  retry(): void {
    this.getLiturgy('')
  }

  selectDay(day: CalendarDay): void {
    if (day === this.selectedDay) {
      return
    }

    this.setDirection('')
    runViewTransition(() => this.selectedDay = day, this.cdr)
  }

  private goTo(year: number, month: number, direction: 'prev' | 'next'): void {
    this.currentYear = year
    this.currentMonth = month
    this.getLiturgy(direction)
  }

  private async getLiturgy(direction: '' | 'prev' | 'next'): Promise<void> {
    const id = ++this.requestId
    const year = this.currentYear
    const month = this.currentMonth

    this.loading = true

    try {
      const result = await this.request.get(`/liturgia/calendario/${year}/${month}`)

      // Se a pessoa já pediu outro mês enquanto este carregava, descarta
      if (id !== this.requestId) {
        return
      }

      const rawDays: any[] = result?.dados ? (Object.values(result.dados)[0] as any[]) || [] : []

      const apply = () => {
        this.buildMonth(year, month, rawDays)
        this.failed = false
        this.loading = false
      }

      // Na primeira carga não há o que animar: a tela ainda está entrando
      if (!this.allLoaded) {
        apply()
        return
      }

      this.setDirection(direction)
      runViewTransition(apply, this.cdr)
    } catch (error) {
      if (id !== this.requestId) {
        return
      }

      console.error('Error fetching liturgical calendar:', error)
      this.failed = true
      this.loading = false
    }
  }

  private buildMonth(year: number, month: number, rawDays: any[]): void {
    const days = rawDays.map(raw => this.toDay(raw))
    const firstWeekday = new Date(year, month - 1, 1).getDay()
    const cells: (CalendarDay | null)[] = [...new Array(firstWeekday).fill(null), ...days]

    while (cells.length % 7 !== 0) {
      cells.push(null)
    }

    this.cells = cells
    this.shownMonthName = MONTHS[month - 1]
    this.shownYear = year
    this.highlights = days.filter(day => day.rank === 'solenidade' || day.rank === 'festa' || (day.preceito && day.rank !== 'domingo'))
    this.selectedDay = days.find(day => day.isToday) || days[0] || null
  }

  private toDay(raw: any): CalendarDay {
    const rank = RANKS[raw.tipo] || { rank: 'feria' as Rank, label: raw.tipo ? raw.tipo.charAt(0).toUpperCase() + raw.tipo.slice(1) : '' }

    return {
      data: raw.data,
      dia: Number(raw.data.split('-')[2]),
      descricao: raw.descricao,
      tempo: raw.tempo || '',
      preceito: !!raw.preceito,
      diaSemana: raw.dia_semana || '',
      rank: rank.rank,
      rankLabel: rank.label,
      seasonColor: this.getSeasonColor(raw.tempo),
      isToday: raw.data === this.todayIso
    }
  }

  // Cor do tempo litúrgico (não considera a cor própria de festas e memórias)
  private getSeasonColor(season: string | undefined): string {
    const name = (season || '').toLowerCase()

    if (name.includes('advento') || name.includes('quaresma')) return '#8a5fb0'
    if (name.includes('natal') || name.includes('páscoa') || name.includes('pascoa')) return '#efe6c6'
    if (name.includes('comum')) return '#5c9a69'

    return '#c8a951'
  }

  // Sentido do deslize na troca de mês (lido pelo CSS global das transições)
  private setDirection(direction: '' | 'prev' | 'next'): void {
    if (isPlatformBrowser(this.platformId)) {
      document.documentElement.dataset['calDir'] = direction
    }
  }

  private toIso(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }
}
