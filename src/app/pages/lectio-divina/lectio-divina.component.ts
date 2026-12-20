import { ChangeDetectorRef, Component, OnInit, ViewChild, ElementRef, HostListener, Inject, PLATFORM_ID } from '@angular/core'
import { CommonModule, isPlatformBrowser } from '@angular/common'
import { DomSanitizer, SafeHtml } from '@angular/platform-browser'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { runViewTransition } from '../../utils/view-transition'

interface LectioDate {
  id: number
  passagem: string
  key: string
  date: Date
}

interface CalendarCell {
  date: Date | null
  lectio: LectioDate | null
}

@Component({
  selector: 'app-lectio-divina',
  standalone: true,
  imports: [CommonModule],
  providers: [RequestService],
  templateUrl: './lectio-divina.component.html',
  styleUrl: './lectio-divina.component.scss'
})
export class LectioDivinaComponent implements OnInit {
  readonly steps = [
    { latin: 'Lectio', name: 'Leitura', text: 'O que o texto diz?' },
    { latin: 'Meditatio', name: 'Meditação', text: 'O que o texto me diz?' },
    { latin: 'Oratio', name: 'Oração', text: 'O que eu digo a Deus?' },
    { latin: 'Contemplatio', name: 'Contemplação', text: 'Permanecer na presença de Deus.' }
  ]
  readonly weekDays: string[] = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
  readonly fontSizes = ['1rem', '1.12rem', '1.26rem', '1.42rem']

  currentMonth: number = this.getBrasiliaDate().getMonth()
  currentYear: number = this.getBrasiliaDate().getFullYear()
  calendarDays: CalendarCell[] = []
  calendarVisible = false

  // Todas as reflexões disponíveis, da mais antiga para a mais recente
  lectios: LectioDate[] = []
  lectioMap: Record<string, LectioDate> = {}
  selected: LectioDate | null = null
  previous: LectioDate | null = null
  next: LectioDate | null = null

  loadedAll: boolean = false
  loading: boolean = false
  failed: boolean = false

  lectioToday: any = null
  safeLectioHtml: SafeHtml | null = null
  fontStep: number = 1

  private requestId = 0

  @ViewChild('calendarContainer') calendarContainer?: ElementRef

  @HostListener('document:click', ['$event'])
  onClickOutside(event: MouseEvent): void {
    if (this.calendarVisible && this.calendarContainer && !this.calendarContainer.nativeElement.contains(event.target as Node)) {
      this.calendarVisible = false
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.calendarVisible = false
  }

  get monthName(): string {
    return new Date(this.currentYear, this.currentMonth).toLocaleString('pt-BR', { month: 'long' })
  }

  get canGoPrevMonth(): boolean {
    const first = this.lectios[0]?.date
    return !!first && (this.currentYear > first.getFullYear() || (this.currentYear === first.getFullYear() && this.currentMonth > first.getMonth()))
  }

  get canGoNextMonth(): boolean {
    const last = this.lectios[this.lectios.length - 1]?.date
    return !!last && (this.currentYear < last.getFullYear() || (this.currentYear === last.getFullYear() && this.currentMonth < last.getMonth()))
  }

  constructor(
    private request: RequestService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  async ngOnInit(): Promise<void> {
    try {
      await this.loadLectioDates()
    } catch (error) {
      console.error('Error fetching lectio dates:', error)
      this.failed = true
      this.loadedAll = true
      return
    }

    // A de hoje, se houver; senão a mais recente
    const today = this.lectioMap[this.keyOf(this.getBrasiliaDate())]
    const lectio = today || this.lectios[this.lectios.length - 1]

    if (lectio) {
      await this.loadSpecificLectio(lectio)
    }

    this.loadedAll = true
  }

  async loadLectioDates(): Promise<void> {
    const resp = await this.request.get('/lectio-divina/datas')
    const items: any[] = resp?.dados?.lectio || []

    this.lectios = items
      .map(item => {
        const [year, month, day] = item.data.split('-').map(Number)
        const date = new Date(year, month - 1, day)
        return { id: item.id, passagem: item.passagem, key: this.keyOf(date), date }
      })
      .sort((a, b) => a.key.localeCompare(b.key))

    this.lectioMap = {}
    for (const lectio of this.lectios) {
      this.lectioMap[lectio.key] = lectio
    }
  }

  toggleCalendar(): void {
    this.calendarVisible = !this.calendarVisible

    // Abre no mês da reflexão que está na tela
    if (this.calendarVisible && this.selected) {
      this.currentMonth = this.selected.date.getMonth()
      this.currentYear = this.selected.date.getFullYear()
      this.generateCalendar()
    }
  }

  generateCalendar(): void {
    const startWeekDay = new Date(this.currentYear, this.currentMonth, 1).getDay()
    const totalDays = new Date(this.currentYear, this.currentMonth + 1, 0).getDate()

    const days: CalendarCell[] = []

    for (let i = 0; i < startWeekDay; i++) {
      days.push({ date: null, lectio: null })
    }

    for (let i = 1; i <= totalDays; i++) {
      const date = new Date(this.currentYear, this.currentMonth, i)
      days.push({ date, lectio: this.lectioMap[this.keyOf(date)] || null })
    }

    this.calendarDays = days
  }

  prevMonth(): void {
    if (!this.canGoPrevMonth) return

    if (this.currentMonth === 0) {
      this.currentMonth = 11
      this.currentYear--
    } else {
      this.currentMonth--
    }
    this.generateCalendar()
  }

  nextMonth(): void {
    if (!this.canGoNextMonth) return

    if (this.currentMonth === 11) {
      this.currentMonth = 0
      this.currentYear++
    } else {
      this.currentMonth++
    }
    this.generateCalendar()
  }

  selectDate(day: CalendarCell): void {
    if (!day.lectio) return

    this.calendarVisible = false
    this.select(day.lectio)
  }

  select(lectio: LectioDate | null): void {
    if (lectio && lectio !== this.selected) {
      this.loadSpecificLectio(lectio)
    }
  }

  changeFont(step: number): void {
    this.fontStep = Math.min(this.fontSizes.length - 1, Math.max(0, this.fontStep + step))
  }

  private keyOf(d: Date): string {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  async loadSpecificLectio(lectio: LectioDate): Promise<void> {
    const id = ++this.requestId
    this.loading = true

    try {
      const result = await this.request.get(`/lectio-divina/${lectio.id}`)

      // Se a pessoa já pediu outra reflexão enquanto esta carregava, descarta
      if (id !== this.requestId) {
        return
      }

      const data = result.dados.lectio

      let cleanHtml = data.conteudo
      cleanHtml = cleanHtml.replace(/&nbsp;/g, ' ')
      cleanHtml = cleanHtml.replace(/<p><\/p>/g, '<p><br></p>')
      const sanitized = this.sanitizeHtml(cleanHtml)
      const safeHtml = this.sanitizer.bypassSecurityTrustHtml(sanitized)

      const apply = () => {
        const index = this.lectios.indexOf(lectio)

        this.lectioToday = data
        this.safeLectioHtml = safeHtml
        this.selected = lectio
        this.previous = index > 0 ? this.lectios[index - 1] : null
        this.next = index >= 0 && index < this.lectios.length - 1 ? this.lectios[index + 1] : null
        this.failed = false
        this.loading = false

        // Quem trocou pela navegação do fim da página volta para o começo do texto
        if (this.loadedAll && isPlatformBrowser(this.platformId) && window.scrollY > 500) {
          window.scrollTo({ top: 0 })
        }
      }

      // Na primeira carga não há o que animar: a tela ainda está entrando
      if (!this.loadedAll) {
        apply()
      } else {
        runViewTransition(apply, this.cdr)
      }
    } catch (error) {
      if (id !== this.requestId) {
        return
      }

      console.error('Error fetching lectio:', error)
      this.failed = true
      this.loading = false
    }
  }

  sanitizeHtml(rawHtml: string): string {
    if (!isPlatformBrowser(this.platformId) || typeof DOMParser === 'undefined') {
      return rawHtml
    }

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

  getBrasiliaDate(): Date {
    const now = new Date()
    const localString = now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })
    return new Date(localString)
  }
}
