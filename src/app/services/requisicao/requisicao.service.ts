import { Injectable } from '@angular/core'
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http'
import { Observable, throwError, firstValueFrom } from 'rxjs'
import { catchError } from 'rxjs/operators'
import { environment } from '../../../environments/environment'

@Injectable()
export class RequestService {
  private url = environment.apiUrl

  constructor(private http: HttpClient) { }

  async get(complemento: string, responseType?: 'blob', options?: any): Promise<any> {
    const headers = this.createHeaders()
    const config: any = { headers, withCredentials: false }

    if (responseType === 'blob') {
      config.responseType = 'blob'
    }

    if (options) {
      Object.assign(config, options)
    }

    return firstValueFrom(
      this.http.get(`${this.url}${complemento}`, config).pipe(
        catchError(this.handleError)
      )
    )
  }

  async getFresh(complemento: string, responseType?: 'blob', options?: any): Promise<any> {
    const separator = complemento.includes('?') ? '&' : '?'
    const cacheBustedComplemento = `${complemento}${separator}_=${Date.now()}`

    return this.get(cacheBustedComplemento, responseType, {
      cache: 'no-store',
      transferCache: false,
      ...options
    })
  }

  async getPaginated(endpoint: string, options?: any): Promise<any[]> {
    const headers = this.createHeaders()
    const allItems: any[] = []
    let page = 1
    let totalPages = 1

    do {
      const config: any = {
        headers,
        withCredentials: false,
        params: { pagina: page }
      }

      if (options) {
        Object.assign(config.params, options)
      }

      const response: any = await firstValueFrom(
        this.http.get(`${this.url}${endpoint}`, config).pipe(
          catchError(this.handleError)
        )
      )

      allItems.push(...response.dados)
      totalPages = response.totalPaginas
      page++
    } while (page <= totalPages)

    return allItems
  }

  async post(complemento: string, body: any): Promise<any> {
    const headers = this.createHeaders()
    return firstValueFrom(
      this.http.post(`${this.url}${complemento}`, body, { headers, withCredentials: true }).pipe(
        catchError(this.handleError)
      )
    )
  }

  async put(complemento: string, body: any): Promise<any> {
    const headers = this.createHeaders()
    return firstValueFrom(
      this.http.put(`${this.url}${complemento}`, body, { headers, withCredentials: true }).pipe(
        catchError(this.handleError)
      )
    )
  }

  async delete(complemento: string): Promise<any> {
    const headers = this.createHeaders()
    return firstValueFrom(
      this.http.delete(`${this.url}${complemento}`, { headers, withCredentials: true }).pipe(
        catchError(this.handleError)
      )
    )
  }

  getPublic(): string {
    return this.url + '/img'
  }

  private createHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    })
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    const hasErrorEvent = typeof ErrorEvent !== 'undefined'
    const isDomError = hasErrorEvent && error.error instanceof ErrorEvent
    const msg = isDomError
      ? error.error.error
      : (typeof error.error === 'string' ? error.error : (error.error?.error || error.message || 'erro'))

    return throwError(() => msg)
  }
}
