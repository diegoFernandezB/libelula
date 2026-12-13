import { useState } from 'react'
import type { FoodItem } from '../../types'
import type { CardEdit } from '../dialog'
import { fmtG, mealCarbs } from '../meal'
import { MEAL_LABEL, type MealType, type Operation } from '../types'
import { NumField } from './NumField'

const STATUS_LABEL = { verified: 'Verificado', estimated: 'Estimado', confirmed: 'Confirmado', pending: 'Pendiente' } as const

export function MealCard({ op, foods, disabled, onEdit }: {
  op: Operation
  foods: FoodItem[]
  disabled: boolean
  onEdit: (e: CardEdit) => void
}) {
  const meal = op.meal!
  const c = mealCarbs(meal)
  const [foodId, setFoodId] = useState('')
  const id = (s: string) => `${op.id}-${s}`

  return (
    <div className="op-card-body">
      <div className="op-grid">
        <label className="op-field" htmlFor={id('tipo')}>
          <span>Tipo de comida</span>
          <select id={id('tipo')} value={meal.mealType ?? ''} disabled={disabled}
            onChange={(e) => onEdit({ type: 'mealType', value: (e.target.value || null) as MealType | null })}>
            <option value="">Sin indicar</option>
            {Object.entries(MEAL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="op-field" htmlFor={id('desc')}>
          <span>Descripción</span>
          <input id={id('desc')} defaultValue={meal.description} disabled={disabled} maxLength={200}
            key={meal.description}
            onBlur={(e) => { if (e.target.value !== meal.description) onEdit({ type: 'description', value: e.target.value }) }} />
        </label>
      </div>

      <fieldset className="op-fieldset" disabled={disabled}>
        <legend>Origen del dato de HDEC</legend>
        <label><input type="radio" name={id('origen')} checked={meal.carbsSource === 'manual'}
          onChange={() => onEdit({ type: 'carbsSource', value: 'manual' })} /> Manual</label>
        <label><input type="radio" name={id('origen')} checked={meal.carbsSource === 'items'}
          onChange={() => onEdit({ type: 'carbsSource', value: 'items' })} /> Suma de alimentos</label>
      </fieldset>

      {meal.carbsSource === 'manual' && (
        <NumField key={`m-${meal.manualCarbsG}`} id={id('manual')} label="HDEC ingresado" unit="g" nullable
          value={meal.manualCarbsG} disabled={disabled} placeholder="sin dato"
          onCommit={(n) => onEdit({ type: 'manualCarbs', value: n })} />
      )}

      {meal.items.length > 0 && (
        <ul className="op-items" aria-label="Alimentos">
          {meal.items.map((it) => (
            <li key={it.id}>
              <div className="op-item-head">
                <strong>{it.name}</strong>
                <span className={`op-chip op-chip-${it.status}`}>{STATUS_LABEL[it.status]}</span>
                <button type="button" className="text-button" disabled={disabled}
                  aria-label={`Quitar ${it.name}`} onClick={() => onEdit({ type: 'removeItem', itemId: it.id })}>Quitar</button>
              </div>
              <div className="op-grid">
                <NumField key={`q-${it.id}-${it.quantity}`} id={id(`q-${it.id}`)} label={`Cantidad (${it.portionLabel})`}
                  value={it.quantity} disabled={disabled} onCommit={(n) => onEdit({ type: 'itemQuantity', itemId: it.id, value: n as number })} />
                <NumField key={`c-${it.id}-${it.carbsPerPortion}`} id={id(`c-${it.id}`)} label="HDEC por porción" unit="g" nullable
                  value={it.carbsPerPortion} disabled={disabled} placeholder="sin dato"
                  onCommit={(n) => onEdit({ type: 'itemCarbs', itemId: it.id, value: n })} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="op-add">
        <label className="op-field" htmlFor={id('add')}>
          <span>Agregar alimento de tu lista</span>
          <select id={id('add')} value={foodId} disabled={disabled} onChange={(e) => setFoodId(e.target.value)}>
            <option value="">Elegir…</option>
            {foods.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.portion})</option>)}
          </select>
        </label>
        <button type="button" className="secondary-button small-button" disabled={disabled || !foodId}
          onClick={() => { onEdit({ type: 'addFood', foodId: Number(foodId) }); setFoodId('') }}>Agregar</button>
      </div>

      <p className="op-total" aria-live="polite">
        {meal.carbsSource === 'manual'
          ? c.valueG !== null ? <>HDEC usado: <strong>{fmtG(c.valueG)} g</strong> (manual)</> : <>HDEC: <strong>sin dato</strong></>
          : c.complete && c.valueG !== null
            ? <>HDEC usado: <strong>{fmtG(c.valueG)} g</strong> (suma de alimentos)</>
            : meal.items.length
              ? <>HDEC: <strong>incompleto</strong> · parcial {fmtG(c.partialG)} g · faltan {c.missing.join(', ')}</>
              : <>HDEC: <strong>sin dato</strong></>}
      </p>
    </div>
  )
}
