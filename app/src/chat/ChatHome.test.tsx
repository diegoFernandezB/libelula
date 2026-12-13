// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { appDb } from '../storage/db'
import { AppSettingsProvider } from '../settings/AppSettingsProvider'
import type { FoodItem } from '../types'
import { ChatHome } from './ChatHome'
import { createChatStore } from './store'

const foods: FoodItem[] = [{ id: 1, name: 'Pan integral', portion: '2 rebanadas', carbs: 28, status: 'verified' }]
HTMLElement.prototype.scrollTo = () => {}
beforeEach(async () => { await appDb.delete(); await appDb.open() })
afterEach(() => cleanup())

function mount(readings: never[] = []) {
  return render(
    <AppSettingsProvider>
      <ChatHome readyToAnimate foods={foods} readings={readings} onImportReadings={() => {}} onNavigate={() => {}} theme="light" />
    </AppSettingsProvider>,
  )
}
const wait = { timeout: 5000 }
const input = () => screen.findByLabelText('Mensaje para el asistente')
async function send(user: ReturnType<typeof userEvent.setup>, text: string) { await user.type(await input(), text + '{Enter}') }
const feed = async () => within(await screen.findByRole('log', {}, wait))
const chip = (name: string | RegExp) => screen.findByRole('button', { name }, wait)

describe('Home = chat', () => {
  it('tras la animación, Libélula presenta el resumen del día dentro de la conversación, con accesos rápidos', async () => {
    mount()
    const f = await feed()
    expect(await f.findByText('Este es tu resumen de hoy.', {}, wait)).toBeTruthy()
    expect(f.getByText('IOB').nextElementSibling?.textContent).toMatch(/no calculable/)
    for (const n of ['Registrar glucemia', 'Registrar insulina', 'Registrar alimentación', 'Registrar actividad']) expect(await chip(n)).toBeTruthy()
    expect(screen.queryByText('Guardar nota')).toBeNull()
  })

  it('el chat está disponible durante la animación (no se bloquea)', async () => {
    mount()
    expect((await input() as HTMLInputElement).disabled).toBe(false)
  })

  it('«Registrar glucemia» pregunta el valor, lo registra y muestra la insignia real', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(await chip('Registrar glucemia'))
    await (await feed()).findByText(/¿Cuál es tu glucemia en mg\/dL\?/) // el campo se habilita al terminar de responder
    await send(user, '145')
    expect(await (await feed()).findByText('Glucemia 145 mg/dL registrada.')).toBeTruthy()
    expect(await screen.findByText('Guardado en tu dispositivo')).toBeTruthy()
    expect((await createChatStore().listOperations())[0].glucose?.valueMgDl).toBe(145)
  })

  it('insulina y actividad dicen con honestidad que aún no existen y no guardan nada', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(await chip('Registrar insulina'))
    expect(await (await feed()).findByText(/próxima etapa, junto con la IOB/)).toBeTruthy()
    expect(await createChatStore().listOperations()).toHaveLength(0)
    expect(screen.queryByText('Guardado en tu dispositivo')).toBeNull()
  })

  it('«cargar datos» muestra la tarjeta del importador CSV dentro del chat', async () => {
    const user = userEvent.setup()
    mount()
    await send(user, 'cargar datos del glucómetro')
    expect(await (await feed()).findByText(/tarjeta para cargar tus lecturas/, {}, wait)).toBeTruthy()
    expect(document.querySelector('input[type="file"]')).toBeTruthy()
  })

  it('al revisar un informe sugiere Glik, solo cambia con autorización y solo por hoy', async () => {
    const user = userEvent.setup()
    mount()
    await send(user, 'quiero ver el informe de la semana')
    expect(await (await feed()).findByText(/Glik .* puede servirte/, {}, wait)).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Luk' }).getAttribute('aria-checked')).toBe('true') // no cambió solo
    await user.click(await chip('Cambiar a Glik por hoy'))
    expect(await (await feed()).findByText(/uso Glik por hoy/)).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Glik' }).getAttribute('aria-checked')).toBe('true')
    // el mood habitual no cambió: el cambio es temporal
    expect((await appDb.settings.get('mood'))?.value ?? 'luk').toBe('luk')
    expect((await appDb.settings.get('moodOverride'))?.value).toMatchObject({ mood: 'glik' })
  })

  it('si rechazas la sugerencia, guarda 48 h de espera', async () => {
    const user = userEvent.setup()
    mount()
    await send(user, 'muéstrame la tendencia')
    await user.click(await chip('Ahora no'))
    await waitFor(async () => {
      const c = (await appDb.settings.get('moodCooldown'))?.value as Record<string, string>
      expect(new Date(c.analysis).getTime() - Date.now()).toBeGreaterThan(47 * 3600000)
    })
  })

  it('el cambio rápido de mood funciona desde el chat sin explicaciones y se conserva', async () => {
    const user = userEvent.setup()
    const first = mount()
    await user.click(await screen.findByRole('radio', { name: 'Gluk' }))
    await waitFor(async () => expect((await appDb.settings.get('mood'))?.value).toBe('gluk'))
    first.unmount()
    mount()
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Gluk' }).getAttribute('aria-checked')).toBe('true'))
  })

  it('cada mood presenta el resumen distinto, pero todos muestran la alerta importante', async () => {
    const user = userEvent.setup()
    mount([{ id: 'x', value: 55, unit: 'mg/dL', recordedAt: new Date().toISOString(), source: 'meter_import' }] as never[])
    const f = await feed()
    expect(await f.findByText('⚠ Última glucemia 55 mg/dL: bajo 70.', {}, wait)).toBeTruthy() // Luk
    await user.click(screen.getByRole('radio', { name: 'Glik' }))
    expect(await screen.findByText('Resumen del día:')).toBeTruthy()
    expect(screen.getAllByRole('alert').some((a) => /55 mg\/dL/.test(a.textContent ?? ''))).toBe(true)
  })
})
