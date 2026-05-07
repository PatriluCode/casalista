import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import {
  AlertTriangle,
  Check,
  ClipboardList,
  LogOut,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react'

const CATEGORIES = [
  'General',
  'Fruta',
  'Verdura',
  'Carne',
  'Pescado',
  'Lácteos',
  'Congelados',
  'Despensa',
  'Bebidas',
  'Limpieza',
  'Higiene',
]

const LOCATIONS = ['Nevera', 'Congelador', 'Despensa', 'Armario', 'Otro']
const UNITS = ['unidad', 'g', 'kg', 'ml', 'l', 'pack']

function daysUntil(dateString) {
  if (!dateString) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const expiry = new Date(`${dateString}T00:00:00`)
  return Math.ceil((expiry - today) / (1000 * 60 * 60 * 24))
}

function expiryLabel(item) {
  const days = daysUntil(item.expiry_date)
  if (days === null) return { text: 'Sin caducidad', className: 'bg-gray-100 text-gray-600' }
  if (days < 0) return { text: 'Caducado', className: 'bg-red-100 text-red-700' }
  if (days === 0) return { text: 'Caduca hoy', className: 'bg-red-100 text-red-700' }
  if (days <= 2) return { text: `Caduca en ${days} días`, className: 'bg-red-100 text-red-700' }
  if (days <= 7) return { text: `Caduca en ${days} días`, className: 'bg-amber-100 text-amber-700' }
  return { text: `Caduca en ${days} días`, className: 'bg-green-100 text-green-700' }
}

export default function App() {
  const [session, setSession] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)

  const [inventory, setInventory] = useState([])
  const [shoppingList, setShoppingList] = useState([])

  const [inventoryForm, setInventoryForm] = useState({
    name: '',
    category: 'General',
    quantity: 1,
    unit: 'unidad',
    location: 'Despensa',
    expiry_date: '',
    notes: '',
  })

  const [shoppingForm, setShoppingForm] = useState({
    name: '',
    category: 'General',
    quantity: 1,
    unit: 'unidad',
    priority: 'media',
  })

  const expiringSoon = useMemo(
    () => inventory.filter((item) => {
      const days = daysUntil(item.expiry_date)
      return days !== null && days <= 7 && days >= 0
    }),
    [inventory],
  )

  const pendingShopping = useMemo(
    () => shoppingList.filter((item) => !item.completed),
    [shoppingList],
  )

  const completedShopping = useMemo(
    () => shoppingList.filter((item) => item.completed),
    [shoppingList],
  )

  async function loadInventory() {
    const { data, error } = await supabase
      .from('inventory_items')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error(error)
      alert('No se pudo cargar el inventario')
      return
    }

    setInventory(data ?? [])
  }

  async function loadShoppingList() {
    const { data, error } = await supabase
      .from('shopping_list_items')
      .select('*')
      .order('completed', { ascending: true })
      .order('created_at', { ascending: false })

    if (error) {
      console.error(error)
      alert('No se pudo cargar la lista de la compra')
      return
    }

    setShoppingList(data ?? [])
  }

  async function loadAllData() {
    await Promise.all([loadInventory(), loadShoppingList()])
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
      if (session) loadAllData()
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) loadAllData()
    })

    const inventoryChannel = supabase
      .channel('inventory-items-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_items' },
        () => loadInventory(),
      )
      .subscribe()

    const shoppingChannel = supabase
      .channel('shopping-list-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shopping_list_items' },
        () => loadShoppingList(),
      )
      .subscribe()

    return () => {
      subscription.unsubscribe()
      supabase.removeChannel(inventoryChannel)
      supabase.removeChannel(shoppingChannel)
    }
  }, [])

  async function signUp() {
    if (!email || !password) {
      alert('Introduce email y contraseña')
      return
    }

    const { error } = await supabase.auth.signUp({ email, password })

    if (error) alert(error.message)
    else alert('Cuenta creada. Si Supabase pide confirmación, revisa tu email.')
  }

  async function signIn() {
    if (!email || !password) {
      alert('Introduce email y contraseña')
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) alert(error.message)
  }

  async function logout() {
    await supabase.auth.signOut()
    setInventory([])
    setShoppingList([])
  }

  async function addInventoryItem(event) {
    event.preventDefault()

    if (!inventoryForm.name.trim()) return

    const { error } = await supabase.from('inventory_items').insert([
      {
        name: inventoryForm.name.trim(),
        category: inventoryForm.category,
        quantity: Number(inventoryForm.quantity) || 1,
        unit: inventoryForm.unit,
        location: inventoryForm.location,
        expiry_date: inventoryForm.expiry_date || null,
        notes: inventoryForm.notes || null,
        status: 'available',
        created_by: session?.user?.id,
      },
    ])

    if (error) {
      console.error(error)
      alert(error.message)
      return
    }

    setInventoryForm({
      name: '',
      category: 'General',
      quantity: 1,
      unit: 'unidad',
      location: 'Despensa',
      expiry_date: '',
      notes: '',
    })
    loadInventory()
  }

  async function deleteInventoryItem(id) {
    const { error } = await supabase.from('inventory_items').delete().eq('id', id)
    if (error) alert(error.message)
    else loadInventory()
  }

  async function addShoppingItem(event) {
    event.preventDefault()

    if (!shoppingForm.name.trim()) return

    const { error } = await supabase.from('shopping_list_items').insert([
      {
        name: shoppingForm.name.trim(),
        category: shoppingForm.category,
        quantity: Number(shoppingForm.quantity) || 1,
        unit: shoppingForm.unit,
        priority: shoppingForm.priority,
        completed: false,
        created_by: session?.user?.id,
      },
    ])

    if (error) {
      console.error(error)
      alert(error.message)
      return
    }

    setShoppingForm({
      name: '',
      category: 'General',
      quantity: 1,
      unit: 'unidad',
      priority: 'media',
    })
    loadShoppingList()
  }

  async function toggleShoppingItem(item) {
    const { error } = await supabase
      .from('shopping_list_items')
      .update({ completed: !item.completed })
      .eq('id', item.id)

    if (error) alert(error.message)
    else loadShoppingList()
  }

  async function deleteShoppingItem(id) {
    const { error } = await supabase.from('shopping_list_items').delete().eq('id', id)
    if (error) alert(error.message)
    else loadShoppingList()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
        <p className="text-gray-500">Cargando CasaLista...</p>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md">
          <div className="w-16 h-16 bg-green-100 text-green-700 rounded-3xl flex items-center justify-center mx-auto mb-5">
            <ShoppingCart size={32} />
          </div>

          <h1 className="text-4xl font-bold text-green-600 mb-2 text-center">CasaLista</h1>
          <p className="text-gray-500 text-center mb-8">Inventario y compra compartida para casa</p>

          <input
            type="email"
            placeholder="Email"
            value={email}
            className="w-full border border-gray-200 rounded-xl p-4 mb-4 outline-none focus:ring-2 focus:ring-green-500"
            onChange={(event) => setEmail(event.target.value)}
          />

          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            className="w-full border border-gray-200 rounded-xl p-4 mb-4 outline-none focus:ring-2 focus:ring-green-500"
            onChange={(event) => setPassword(event.target.value)}
          />

          <button onClick={signIn} className="w-full bg-green-600 text-white p-4 rounded-xl mb-3 font-semibold">
            Entrar
          </button>

          <button onClick={signUp} className="w-full border border-green-600 text-green-600 p-4 rounded-xl font-semibold">
            Crear cuenta
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-6">
      <div className="max-w-6xl mx-auto pb-10">
        <header className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-4xl font-bold text-green-600">CasaLista</h1>
            <p className="text-gray-500">Control de inventario y lista de compra compartida</p>
          </div>

          <button onClick={logout} className="bg-red-500 text-white px-4 py-2 rounded-xl flex items-center gap-2 w-fit">
            <LogOut size={18} />
            Logout
          </button>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <DashboardCard icon={<Package />} title="Inventario" value={inventory.length} color="text-green-600" />
          <DashboardCard icon={<AlertTriangle />} title="Por caducar" value={expiringSoon.length} color="text-orange-500" />
          <DashboardCard icon={<ClipboardList />} title="Lista compra" value={pendingShopping.length} color="text-blue-500" />
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white p-6 rounded-3xl shadow">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-2xl font-bold">Inventario</h2>
              <span className="text-sm text-gray-500">{inventory.length} productos</span>
            </div>

            <form onSubmit={addInventoryItem} className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
              <input
                type="text"
                placeholder="Producto"
                value={inventoryForm.name}
                onChange={(event) => setInventoryForm({ ...inventoryForm, name: event.target.value })}
                className="md:col-span-2 border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
              />

              <select
                value={inventoryForm.category}
                onChange={(event) => setInventoryForm({ ...inventoryForm, category: event.target.value })}
                className="border border-gray-200 rounded-xl p-3"
              >
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>

              <select
                value={inventoryForm.location}
                onChange={(event) => setInventoryForm({ ...inventoryForm, location: event.target.value })}
                className="border border-gray-200 rounded-xl p-3"
              >
                {LOCATIONS.map((location) => <option key={location}>{location}</option>)}
              </select>

              <input
                type="number"
                min="0"
                step="0.1"
                value={inventoryForm.quantity}
                onChange={(event) => setInventoryForm({ ...inventoryForm, quantity: event.target.value })}
                className="border border-gray-200 rounded-xl p-3"
              />

              <select
                value={inventoryForm.unit}
                onChange={(event) => setInventoryForm({ ...inventoryForm, unit: event.target.value })}
                className="border border-gray-200 rounded-xl p-3"
              >
                {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
              </select>

              <input
                type="date"
                value={inventoryForm.expiry_date}
                onChange={(event) => setInventoryForm({ ...inventoryForm, expiry_date: event.target.value })}
                className="border border-gray-200 rounded-xl p-3 md:col-span-2"
              />

              <button type="submit" className="md:col-span-2 bg-green-600 text-white p-3 rounded-xl font-semibold flex items-center justify-center gap-2">
                <Plus size={18} />
                Añadir al inventario
              </button>
            </form>

            <div className="space-y-3 max-h-[520px] overflow-auto pr-1">
              {inventory.length === 0 && <EmptyState text="Todavía no hay productos en inventario." />}
              {inventory.map((item) => {
                const label = expiryLabel(item)
                return (
                  <div key={item.id} className="border border-gray-100 rounded-2xl p-4 flex justify-between items-start gap-3">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-sm text-gray-500">
                        {item.quantity} {item.unit} · {item.category} · {item.location || 'Sin ubicación'}
                      </p>
                      <span className={`inline-block mt-2 text-xs px-2 py-1 rounded-full ${label.className}`}>{label.text}</span>
                    </div>

                    <button onClick={() => deleteInventoryItem(item.id)} className="bg-red-50 text-red-600 p-2 rounded-xl">
                      <Trash2 size={18} />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="space-y-8">
            <div className="bg-white p-6 rounded-3xl shadow">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-2xl font-bold">Lista de la compra</h2>
                <span className="text-sm text-gray-500">{pendingShopping.length} pendientes</span>
              </div>

              <form onSubmit={addShoppingItem} className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
                <input
                  type="text"
                  placeholder="Producto a comprar"
                  value={shoppingForm.name}
                  onChange={(event) => setShoppingForm({ ...shoppingForm, name: event.target.value })}
                  className="md:col-span-2 border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-green-500"
                />

                <select
                  value={shoppingForm.category}
                  onChange={(event) => setShoppingForm({ ...shoppingForm, category: event.target.value })}
                  className="border border-gray-200 rounded-xl p-3"
                >
                  {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                </select>

                <select
                  value={shoppingForm.priority}
                  onChange={(event) => setShoppingForm({ ...shoppingForm, priority: event.target.value })}
                  className="border border-gray-200 rounded-xl p-3"
                >
                  <option value="alta">Alta</option>
                  <option value="media">Media</option>
                  <option value="baja">Baja</option>
                </select>

                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={shoppingForm.quantity}
                  onChange={(event) => setShoppingForm({ ...shoppingForm, quantity: event.target.value })}
                  className="border border-gray-200 rounded-xl p-3"
                />

                <select
                  value={shoppingForm.unit}
                  onChange={(event) => setShoppingForm({ ...shoppingForm, unit: event.target.value })}
                  className="border border-gray-200 rounded-xl p-3"
                >
                  {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
                </select>

                <button type="submit" className="md:col-span-2 bg-blue-600 text-white p-3 rounded-xl font-semibold flex items-center justify-center gap-2">
                  <Plus size={18} />
                  Añadir a la compra
                </button>
              </form>

              <ShoppingItems
                title="Pendientes"
                items={pendingShopping}
                onToggle={toggleShoppingItem}
                onDelete={deleteShoppingItem}
              />

              {completedShopping.length > 0 && (
                <ShoppingItems
                  title="Comprados"
                  items={completedShopping}
                  onToggle={toggleShoppingItem}
                  onDelete={deleteShoppingItem}
                  completed
                />
              )}
            </div>

            <div className="bg-white p-6 rounded-3xl shadow">
              <h2 className="text-2xl font-bold mb-4">Alertas de caducidad</h2>
              <div className="space-y-3">
                {expiringSoon.length === 0 && <EmptyState text="No hay productos próximos a caducar." />}
                {expiringSoon.map((item) => {
                  const label = expiryLabel(item)
                  return (
                    <div key={item.id} className="flex items-center justify-between border border-gray-100 rounded-2xl p-4">
                      <div>
                        <p className="font-semibold">{item.name}</p>
                        <p className="text-sm text-gray-500">{item.category} · {item.location}</p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${label.className}`}>{label.text}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

function DashboardCard({ icon, title, value, color }) {
  return (
    <div className="bg-white p-6 rounded-3xl shadow flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold text-gray-700 mb-2">{title}</h2>
        <p className={`text-4xl font-bold ${color}`}>{value}</p>
      </div>
      <div className="bg-gray-100 p-3 rounded-2xl text-gray-500">{icon}</div>
    </div>
  )
}

function ShoppingItems({ title, items, onToggle, onDelete, completed = false }) {
  return (
    <div className="mb-5">
      <h3 className="font-semibold text-gray-700 mb-3">{title}</h3>
      <div className="space-y-3">
        {items.length === 0 && !completed && <EmptyState text="No hay productos pendientes." />}
        {items.map((item) => (
          <div key={item.id} className="border border-gray-100 rounded-2xl p-4 flex items-center justify-between gap-3">
            <button
              onClick={() => onToggle(item)}
              className={`w-9 h-9 rounded-xl flex items-center justify-center border ${item.completed ? 'bg-green-600 text-white border-green-600' : 'border-gray-300 text-gray-400'}`}
            >
              {item.completed && <Check size={18} />}
            </button>

            <div className="flex-1">
              <p className={`font-semibold ${item.completed ? 'line-through text-gray-400' : ''}`}>{item.name}</p>
              <p className="text-sm text-gray-500">
                {item.quantity} {item.unit} · {item.category} · Prioridad {item.priority}
              </p>
            </div>

            <button onClick={() => onDelete(item.id)} className="bg-red-50 text-red-600 p-2 rounded-xl">
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function EmptyState({ text }) {
  return <p className="text-sm text-gray-400 bg-gray-50 rounded-2xl p-4">{text}</p>
}
