// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { appDb } from './storage/db'

HTMLElement.prototype.scrollTo = () => {}
beforeEach(async () => { await appDb.delete(); await appDb.open() })
afterEach(() => cleanup())
const wait = { timeout: 5000 }
const nav = async () => within(await screen.findByRole('navigation', { name: 'Navegación principal' }, wait))

describe('App: navegación superior y botón Volver', () => {
  it('la navegación está en la barra superior (no hay barra lateral) con las 5 secciones', async () => {
    const { container } = render(<App />)
    const n = await nav()
    for (const label of ['Home', 'Alimentos', 'Registrar', 'Analítica', 'Ejercicios']) expect(n.getByRole('button', { name: label })).toBeTruthy()
    expect(container.querySelector('aside.sidebar')).toBeNull()
    expect(n.getByRole('button', { name: 'Home' }).getAttribute('aria-current')).toBe('page')
  })

  it('Home es el chat: no hay panel de ejemplo ni botón Volver', async () => {
    render(<App />)
    expect(await screen.findByLabelText('Mensaje para el asistente', {}, wait)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull()
  })

  it('todas las secciones tienen botón Volver y regresan a la vista anterior', async () => {
    const user = userEvent.setup()
    render(<App />)
    const n = await nav()
    for (const label of ['Alimentos', 'Registrar', 'Analítica', 'Ejercicios']) {
      await user.click(n.getByRole('button', { name: label }))
      expect(n.getByRole('button', { name: label }).getAttribute('aria-current')).toBe('page')
      await user.click(await screen.findByRole('button', { name: 'Volver' }))
      expect(await screen.findByLabelText('Mensaje para el asistente')).toBeTruthy()
    }
  })

  it('Mi espacio (avatar) también tiene Volver y reúne apariencia, preferencias y configuración en una pestaña', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Mi espacio' }, wait))
    expect(await screen.findByRole('button', { name: 'Volver' })).toBeTruthy()
    for (const h of ['Perfil', 'Apariencia', 'Preferencias']) {
      expect(screen.getByRole('heading', { name: h })).toBeTruthy()
    }
    expect(screen.getByRole('tab', { name: 'Parámetros' })).toBeTruthy()
    await user.click(screen.getByRole('tab', { name: 'Moods' }))
    expect(await screen.findByRole('heading', { name: 'Libélula Moods' })).toBeTruthy()
    for (const m of ['Luk', 'Glik', 'Gluk']) expect(screen.getByRole('heading', { name: m })).toBeTruthy()
  })

  it('el tema elegido en Mi espacio se aplica y se guarda', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Mi espacio' }, wait))
    await user.click(await screen.findByRole('radio', { name: 'Oscuro' }))
    expect(container.querySelector('.app-shell')?.getAttribute('data-theme')).toBe('dark')
    expect((await appDb.settings.get('theme'))?.value).toBe('dark')
  })

  it('Ejercicios: el buscador pide 2 letras y avisa que no indica cuánto ni cuándo ejercitarte', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click((await nav()).getByRole('button', { name: 'Ejercicios' }))
    expect(await screen.findByText('Escribe al menos 2 letras para buscar.')).toBeTruthy()
    expect(screen.getByText(/No indica cuánto ni cuándo ejercitarte/)).toBeTruthy()
  })
})