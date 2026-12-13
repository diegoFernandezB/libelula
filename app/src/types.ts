export type Page = 'home' | 'register' | 'foods' | 'analytics' | 'space' | 'settings' | 'rapid' | 'meal'

export type FoodItem = {
  id: number
  name: string
  portion: string
  carbs: number | null
  status: 'verified' | 'estimated' | 'confirmed' | 'pending'
  confirmedByUser?: boolean
}
