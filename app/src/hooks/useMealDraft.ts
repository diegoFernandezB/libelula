import { useMemo, useState } from 'react'

export type FoodItem = {
  id: number
  name: string
  portion: string
  carbs: number | null
  status: 'verified' | 'estimated' | 'confirmed' | 'pending'
  confirmedByUser?: boolean
}

const initialFoods: FoodItem[] = [
  { id: 1, name: 'Pan integral', portion: '2 rebanadas', carbs: 28, status: 'verified' },
  { id: 2, name: 'Palta', portion: '½ unidad', carbs: 4, status: 'verified' },
  { id: 3, name: 'Yogur natural', portion: '1 pote', carbs: 15, status: 'estimated' },
]

export function useMealDraft() {
  const [foods, setFoods] = useState<FoodItem[]>(initialFoods)
  const [showAddFood, setShowAddFood] = useState(false)
  const [newFoodName, setNewFoodName] = useState('')
  const [newFoodCarbs, setNewFoodCarbs] = useState('')
  const [newFoodStatus, setNewFoodStatus] = useState<'verified' | 'estimated' | 'pending'>('pending')
  const [correction, setCorrection] = useState('0')
  const [mealNote, setMealNote] = useState('Almuerzo')

  const confirmedCarbs = useMemo(
    () =>
      foods.reduce(
        (sum, item) =>
          sum +
          ((item.status === 'verified' || item.status === 'confirmed') && item.carbs !== null
            ? item.carbs
            : 0),
        0,
      ),
    [foods],
  )

  const proposedCarbs = useMemo(
    () =>
      foods.reduce(
        (sum, item) =>
          sum + (item.status === 'estimated' && item.carbs !== null ? item.carbs : 0),
        0,
      ),
    [foods],
  )

  const closeAddFood = () => {
    setShowAddFood(false)
  }

  const addFood = () => {
    if (!newFoodName.trim()) return
    const carbs = newFoodCarbs.trim() === '' ? null : Number(newFoodCarbs)
    if (carbs !== null && (!Number.isFinite(carbs) || carbs < 0)) return
    setFoods((current) => [
      ...current,
      {
        id: Date.now(),
        name: newFoodName.trim(),
        portion: '1 porción',
        carbs,
        status: carbs === null ? 'pending' : newFoodStatus,
      },
    ])
    setNewFoodName('')
    setNewFoodCarbs('')
    setNewFoodStatus('pending')
    setShowAddFood(false)
  }

  const confirmEstimate = (id: number) => {
    setFoods((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status: 'confirmed', confirmedByUser: true } : item,
      ),
    )
  }

  const removeFood = (id: number) => {
    setFoods((current) => current.filter((item) => item.id !== id))
  }

  return {
    foods,
    confirmedCarbs,
    proposedCarbs,
    showAddFood,
    setShowAddFood,
    closeAddFood,
    newFoodName,
    setNewFoodName,
    newFoodCarbs,
    setNewFoodCarbs,
    newFoodStatus,
    setNewFoodStatus,
    correction,
    setCorrection,
    mealNote,
    setMealNote,
    addFood,
    confirmEstimate,
    removeFood,
  }
}