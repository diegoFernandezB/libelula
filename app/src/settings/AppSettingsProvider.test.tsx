// @vitest-environment jsdom
import { useEffect } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { appDb } from '../storage/db'
import { AppSettingsProvider } from './AppSettingsProvider'
import { useSettings } from './settingsContext'

beforeEach(async () => { await appDb.delete(); await appDb.open() })
afterEach(() => cleanup())

let api: ReturnType<typeof useSettings>
function Probe() {
  const s = useSettings()
  useEffect(() => { api = s })
  return <p>{s.loaded ? `${s.theme}|${s.mood}|${s.baseMood}|${s.moodToday}` : 'cargando'}</p>
}
const mount = () => render(<AppSettingsProvider><Probe /></AppSettingsProvider>)

describe('AppSettingsProvider', () => {
  it('parte con tema automático y Luk como mood predeterminado', async () => {
    mount()
    expect(await screen.findByText('system|luk|luk|false')).toBeTruthy()
  })
  it('guarda tema y mood y los recupera al reabrir', async () => {
    const first = mount()
    await screen.findByText('system|luk|luk|false')
    act(() => { api.setTheme('dark'); api.setMood('gluk') })
    await waitFor(async () => expect((await appDb.settings.get('mood'))?.value).toBe('gluk'))
    first.unmount()
    mount()
    expect(await screen.findByText('dark|gluk|gluk|false')).toBeTruthy()
  })
  it('el mood «por hoy» no reemplaza al habitual y vence', async () => {
    const first = mount()
    await screen.findByText('system|luk|luk|false')
    act(() => api.setMoodToday('glik'))
    expect(await screen.findByText('system|glik|luk|true')).toBeTruthy()
    first.unmount()
    await appDb.settings.put({ key: 'moodOverride', value: { mood: 'glik', until: new Date(Date.now() - 1000).toISOString() } })
    mount()
    expect(await screen.findByText('system|luk|luk|false')).toBeTruthy() // venció
  })
  it('ignora valores inválidos guardados', async () => {
    await appDb.settings.bulkPut([{ key: 'mood', value: 'otro' }, { key: 'theme', value: 'rojo' }])
    mount()
    expect(await screen.findByText('system|luk|luk|false')).toBeTruthy()
  })
})
