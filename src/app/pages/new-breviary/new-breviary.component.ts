import { Component } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { QuillModule } from 'ngx-quill'
import { LocalRequestService } from '../../services/local-request/local-request.service'

type HourKey = 'oficioLeitura' | 'laudes' | 'tercia' | 'sexta' | 'noa' | 'vesperas' | 'completas'

@Component({
  selector: 'app-new-breviary',
  standalone: true,
  imports: [CommonModule, FormsModule, QuillModule],
  templateUrl: './new-breviary.component.html',
  styleUrl: './new-breviary.component.scss'
})
export class NewBreviaryComponent {
  readonly hours: { key: HourKey, name: string }[] = [
    { key: 'oficioLeitura', name: 'Ofício de Leituras' },
    { key: 'laudes', name: 'Laudes' },
    { key: 'tercia', name: 'Tércia' },
    { key: 'sexta', name: 'Sexta' },
    { key: 'noa', name: 'Noa' },
    { key: 'vesperas', name: 'Vésperas' },
    { key: 'completas', name: 'Completas' }
  ]

  // Uma hora de cada vez no editor
  currentHour: HourKey = 'oficioLeitura'

  oficioLeitura = ''
  laudes = ''
  tercia = ''
  sexta = ''
  noa = ''
  vesperas = ''
  completas = ''
  language = 'pt_BR'
  liturgicalCycle = ''
  day = ''
  month = ''
  success = false
  errorMessage = ''
  loading = false

  constructor(private request: LocalRequestService) { }

  get currentName(): string {
    return this.hours.find(hour => hour.key === this.currentHour)?.name || ''
  }

  get filledCount(): number {
    return this.hours.filter(hour => !!this[hour.key]).length
  }

  get canSubmit(): boolean {
    return !this.loading && this.liturgicalCycle !== '' && this.day !== '' && this.month !== '' && this.filledCount > 0
  }

  async submit(): Promise<void> {
    if (!this.canSubmit) {
      return
    }

    this.loading = true
    this.success = false
    this.errorMessage = ''

    try {
      await this.request.post('/liturgia-das-horas/nova', {
        oficio_leitura: this.oficioLeitura,
        laudes: this.laudes,
        tercia: this.tercia,
        sexta: this.sexta,
        noa: this.noa,
        vesperas: this.vesperas,
        completas: this.completas,
        lingua: this.language,
        ciclo_liturgico: Number(this.liturgicalCycle),
        dia: Number(this.day),
        mes: Number(this.month)
      })

      this.success = true
      this.oficioLeitura = ''
      this.laudes = ''
      this.tercia = ''
      this.sexta = ''
      this.noa = ''
      this.vesperas = ''
      this.completas = ''
      this.liturgicalCycle = ''
      this.day = ''
      this.month = ''
      this.currentHour = 'oficioLeitura'
    } catch (err: any) {
      this.errorMessage = typeof err === 'string' && err !== 'undefined' ? err : (err?.message || 'não foi possível falar com o servidor.')
    }

    this.loading = false
  }
}
