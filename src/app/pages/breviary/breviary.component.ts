import { ChangeDetectorRef, Component, ElementRef, HostListener, Inject, OnInit, PLATFORM_ID, ViewChild } from '@angular/core'
import { CommonModule, isPlatformBrowser } from '@angular/common'
import { DomSanitizer, SafeHtml } from '@angular/platform-browser'
import { RequestService } from '../../services/requisicao/requisicao.service'
import { runViewTransition } from '../../utils/view-transition'

interface Hour {
  part: string
  name: string
  latin: string
  when: string
}

@Component({
  selector: 'app-breviary',
  standalone: true,
  imports: [CommonModule],
  providers: [RequestService],
  templateUrl: './breviary.component.html',
  styleUrl: './breviary.component.scss'
})
export class BreviaryComponent implements OnInit {
  readonly hours: Hour[] = [
    { part: 'oficio_leitura', name: 'Ofício', latin: 'Officium lectionis', when: 'A qualquer hora' },
    { part: 'laudes', name: 'Laudes', latin: 'Laudes matutinae', when: 'Ao amanhecer' },
    { part: 'tercia', name: 'Tércia', latin: 'Tertia', when: 'Meio da manhã' },
    { part: 'sexta', name: 'Sexta', latin: 'Sexta', when: 'Meio-dia' },
    { part: 'noa', name: 'Noa', latin: 'Nona', when: 'Meio da tarde' },
    { part: 'vesperas', name: 'Vésperas', latin: 'Vesperae', when: 'Ao entardecer' },
    { part: 'completas', name: 'Completas', latin: 'Completorium', when: 'Antes de dormir' }
  ]
  readonly weekDays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
  readonly fontSizes = ['1rem', '1.12rem', '1.26rem', '1.42rem']

  loaded = false
  loading = false
  failed = false

  safeLiturgyHtml: SafeHtml | null = null
  liturgy: any = null
  currentPart = 'oficio_leitura'
  language = 'pt_BR'
  fontStep = 1
  calendarVisible = false

  currentMonth = this.getBrasiliaDate().getMonth()
  currentYear = this.getBrasiliaDate().getFullYear()
  calendarDays: (Date | null)[] = []
  selectedDate: Date = this.getBrasiliaDate()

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

  constructor(
    private request: RequestService,
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  get monthName(): string {
    return new Date(this.currentYear, this.currentMonth).toLocaleString('pt-BR', { month: 'long' })
  }

  get currentHour(): Hour {
    return this.hours.find(hour => hour.part === this.currentPart) || this.hours[0]
  }

  get isToday(): boolean {
    return this.sameDay(this.selectedDate, this.getBrasiliaDate())
  }

  async ngOnInit(): Promise<void> {
    // O texto é montado no navegador (precisa do DOMParser para a limpeza do HTML)
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    // Já abre na hora canônica do momento
    this.currentPart = this.hourForNow()

    await this.loadLiturgy()
    this.loaded = true
    this.showActiveHour()
  }

  toggleCalendar(): void {
    this.calendarVisible = !this.calendarVisible

    // Abre no mês do dia que está na tela
    if (this.calendarVisible) {
      this.currentMonth = this.selectedDate.getMonth()
      this.currentYear = this.selectedDate.getFullYear()
      this.generateCalendar()
    }
  }

  generateCalendar(): void {
    const startWeekDay = new Date(this.currentYear, this.currentMonth, 1).getDay()
    const totalDays = new Date(this.currentYear, this.currentMonth + 1, 0).getDate()

    const days: (Date | null)[] = new Array(startWeekDay).fill(null)

    for (let i = 1; i <= totalDays; i++) {
      days.push(new Date(this.currentYear, this.currentMonth, i))
    }

    this.calendarDays = days
  }

  prevMonth(): void {
    if (this.currentMonth === 0) {
      this.currentMonth = 11
      this.currentYear--
    } else this.currentMonth--
    this.generateCalendar()
  }

  nextMonth(): void {
    if (this.currentMonth === 11) {
      this.currentMonth = 0
      this.currentYear++
    } else this.currentMonth++
    this.generateCalendar()
  }

  isSelected(date: Date): boolean {
    return this.sameDay(date, this.selectedDate)
  }

  selectDate(date: Date): void {
    this.calendarVisible = false

    if (!this.sameDay(date, this.selectedDate)) {
      this.selectedDate = date
      this.loadLiturgy()
    }
  }

  shiftDay(days: number): void {
    const date = new Date(this.selectedDate)
    date.setDate(date.getDate() + days)
    this.selectedDate = date
    this.loadLiturgy()
  }

  goToToday(): void {
    this.selectedDate = this.getBrasiliaDate()
    this.loadLiturgy()
  }

  async loadLiturgy(): Promise<void> {
    const id = ++this.requestId
    this.loading = true

    const date = this.selectedDate
    const year = date.getFullYear()
    const month = date.getMonth() + 1
    const day = date.getDate()

    try {
      const resp = await this.request.get(`/liturgia/das-horas/${year}/${month}/${day}?lang=${this.language}`)

      // Se a pessoa já pediu outro dia enquanto este carregava, descarta
      if (id !== this.requestId) {
        return
      }

      const data = resp?.dados?.[0] || null

      this.apply(() => {
        this.liturgy = data
        this.failed = false
        this.loading = false
        this.updateDisplayedPart()
      })
    } catch (error) {
      if (id !== this.requestId) {
        return
      }

      console.error('Error fetching liturgy of the hours:', error)
      this.apply(() => {
        this.liturgy = null
        this.safeLiturgyHtml = null
        this.failed = true
        this.loading = false
      })
    }
  }

  updateDisplayedPart(): void {
    const html: string = this.liturgy?.[this.currentPart] || ''

    if (!html) {
      this.safeLiturgyHtml = null
      return
    }

    const prepared = html
      .replace(/&nbsp;/g, ' ')
      // Quebras de linha entre as tags e <br> soltos entre parágrafos viravam espaços em branco a mais
      .replace(/>\s*\n\s*</g, '><')
      .replace(/<\/p>(\s*<br\s*\/?>)+/g, '</p>')
      // Sinais de versículo e resposta em vermelho, como nas rubricas
      .replace(/([℣℟]\.?)/g, '<span class="sinal">$1</span>')

    this.safeLiturgyHtml = this.sanitizer.bypassSecurityTrustHtml(this.sanitizeHtml(prepared))
  }

  changePart(part: string): void {
    if (part === this.currentPart) {
      return
    }

    this.apply(() => {
      this.currentPart = part
      this.updateDisplayedPart()
    })
    this.showActiveHour()
  }

  setLanguage(language: string): void {
    if (language !== this.language) {
      this.language = language
      this.loadLiturgy()
    }
  }

  changeFont(step: number): void {
    this.fontStep = Math.min(this.fontSizes.length - 1, Math.max(0, this.fontStep + step))
  }

  sanitizeHtml(rawHtml: string): string {
    const parser = new DOMParser()
    const doc = parser.parseFromString(rawHtml, 'text/html')
    const allowedTags = ['P', 'BR', 'STRONG', 'EM', 'B', 'I', 'U', 'S', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'IMG', 'PRE', 'CODE', 'SPAN', 'DIV']

    doc.body.querySelectorAll<HTMLElement>('*').forEach(el => {
      if (!allowedTags.includes(el.tagName)) {
        el.remove()
        return
      }

      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase()
        const value = attr.value.trim().toLowerCase()

        // Nada de eventos embutidos nem de links que executam código
        if (name.startsWith('on') || ((name === 'href' || name === 'src') && value.startsWith('javascript:'))) {
          el.removeAttribute(attr.name)
          continue
        }

        // Do estilo embutido só o alinhamento do texto é mantido
        if (name === 'style') {
          const align = /text-align\s*:\s*(left|right|center|justify)/.exec(value)
          if (align) {
            el.setAttribute('style', `text-align: ${align[1]};`)
          } else {
            el.removeAttribute('style')
          }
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

  // Na primeira carga não há o que animar; depois, a troca de conteúdo muda a altura com animação
  private apply(update: () => void): void {
    if (!this.loaded) {
      update()
    } else {
      runViewTransition(update, this.cdr)
    }
  }

  // No celular as horas são uma faixa horizontal: mantém a hora ativa à vista
  private showActiveHour(): void {
    setTimeout(() => {
      const strip = document.querySelector<HTMLElement>('.hours')
      const active = strip?.querySelector<HTMLElement>('.hour--active')

      if (strip && active && strip.scrollWidth > strip.clientWidth) {
        strip.scrollTo({ left: active.offsetLeft - strip.clientWidth / 2 + active.offsetWidth / 2, behavior: 'smooth' })
      }
    }, 80)
  }

  private hourForNow(): string {
    const hour = this.getBrasiliaDate().getHours()

    if (hour >= 5 && hour < 9) return 'laudes'
    if (hour >= 9 && hour < 12) return 'tercia'
    if (hour >= 12 && hour < 15) return 'sexta'
    if (hour >= 15 && hour < 17) return 'noa'
    if (hour >= 17 && hour < 21) return 'vesperas'
    return 'completas'
  }

  private sameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  }
}
