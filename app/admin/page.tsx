'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { supabase, Producto } from '../supabase';

export default function AdminPage() {
  const PIN_POR_DEFECTO = '1234';
  const [autenticado, setAutenticado] = useState(false);
  const [pinIngresado, setPinIngresado] = useState('');
  const [errorPin, setErrorPin] = useState(false);

  const [pestanaActiva, setPestanaActiva] = useState<'stock' | 'ventas'>('stock');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensajeToast, setMensajeToast] = useState<string | null>(null);
  const [guardandoId, setGuardandoId] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState('');
  const [filtroStock, setFiltroStock] = useState<'todos' | 'agotados' | 'bajo' | 'normal'>('todos');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('Todas');

  // Modal producto
  const [modalAbierto, setModalAbierto] = useState(false);
  const [productoEnEdicion, setProductoEnEdicion] = useState<Producto | null>(null);
  const [formulario, setFormulario] = useState({
    nombre: '',
    categoria: 'Yeso',
    descripcion: '',
    precio_minorista: '',
    precio_mayorista: '',
    cantidad_minima_mayorista: '20',
    stock: '10',
    imagen: '',
  });
  const [subiendoImagen, setSubiendoImagen] = useState(false);
  const [imagenesExtra, setImagenesExtra] = useState<string[]>([]);
  const [urlImagenNueva, setUrlImagenNueva] = useState('');
  const MAX_IMAGENES_EXTRA = 2;

  const mostrarToast = (msg: string) => {
    setMensajeToast(msg);
    setTimeout(() => setMensajeToast(null), 3000);
  };

  // Verificar sesión
  useEffect(() => {
    if (sessionStorage.getItem('admin_noema_auth') === 'true') setAutenticado(true);
  }, []);

  const cargarProductos = async () => {
    setCargando(true);
    const { data, error } = await supabase.from('productos').select('*').order('created_at', { ascending: false });
    if (!error && data) setProductos(data as Producto[]);
    setCargando(false);
  };

  useEffect(() => {
    if (autenticado) cargarProductos();
  }, [autenticado]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinIngresado === PIN_POR_DEFECTO) {
      setAutenticado(true);
      setErrorPin(false);
      sessionStorage.setItem('admin_noema_auth', 'true');
    } else {
      setErrorPin(true);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('admin_noema_auth');
    setAutenticado(false);
    setPinIngresado('');
  };

  // Métricas de stock
  const categorias = useMemo(() => ['Todas', ...Array.from(new Set(productos.map(p => p.categoria)))], [productos]);
  const categoriasSelect = useMemo(() => {
    const base = ['Yeso', 'Sahumerios', 'Souvenirs', 'Sahumerios x Mayor', 'Combos', 'Defumación y Carbones'];
    const existentes = productos.map(p => p.categoria).filter(Boolean);
    return Array.from(new Set([...base, ...existentes]));
  }, [productos]);

  const totalProductos = productos.length;
  const sinStock = productos.filter(p => (p.stock || 0) === 0).length;
  const stockBajo = productos.filter(p => (p.stock || 0) > 0 && (p.stock || 0) < 5).length;

  const productosFiltrados = useMemo(() => {
    return productos.filter(p => {
      const coincideBusqueda = p.nombre.toLowerCase().includes(busqueda.toLowerCase());
      const coincideCategoria = categoriaSeleccionada === 'Todas' || p.categoria === categoriaSeleccionada;
      const stock = p.stock || 0;
      const coincideStock =
        filtroStock === 'todos' ? true :
        filtroStock === 'agotados' ? stock === 0 :
        filtroStock === 'bajo' ? stock > 0 && stock < 5 :
        stock >= 5;
      return coincideBusqueda && coincideCategoria && coincideStock;
    });
  }, [productos, busqueda, categoriaSeleccionada, filtroStock]);

  // Actualizar campo rápido (stock/precios)
  const actualizarCampo = async (id: string, updates: Partial<Producto>) => {
    setGuardandoId(id);
    const { error } = await supabase.from('productos').update(updates).eq('id', id);
    if (!error) {
      setProductos(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
      mostrarToast('¡Guardado!');
    } else {
      alert('Error al guardar: ' + error.message);
    }
    setGuardandoId(null);
  };

  const ajustarStock = (prod: Producto, delta: number) => {
    const nuevoStock = Math.max(0, (prod.stock || 0) + delta);
    actualizarCampo(prod.id, { stock: nuevoStock });
  };

  const eliminarProducto = async (prod: Producto) => {
    if (!confirm(`¿Eliminar "${prod.nombre}"?`)) return;
    const { error } = await supabase.from('productos').delete().eq('id', prod.id);
    if (!error) {
      setProductos(prev => prev.filter(p => p.id !== prod.id));
      mostrarToast(`"${prod.nombre}" eliminado`);
    }
  };

  // Modal crear/editar
  const abrirModalCrear = () => {
    setProductoEnEdicion(null);
    setFormulario({ nombre: '', categoria: 'Yeso', descripcion: '', precio_minorista: '', precio_mayorista: '', cantidad_minima_mayorista: '20', stock: '10', imagen: '' });
    setImagenesExtra([]);
    setUrlImagenNueva('');
    setModalAbierto(true);
  };

  const abrirModalEditar = (prod: Producto) => {
    setProductoEnEdicion(prod);
    setFormulario({
      nombre: prod.nombre,
      categoria: prod.categoria,
      descripcion: prod.descripcion || '',
      precio_minorista: prod.precio_minorista.toString(),
      precio_mayorista: prod.precio_mayorista?.toString() || '',
      cantidad_minima_mayorista: prod.cantidad_minima_mayorista?.toString() || '20',
      stock: (prod.stock || 0).toString(),
      imagen: prod.imagen || '',
    });
    setImagenesExtra(Array.isArray(prod.imagenes) ? [...prod.imagenes] : []);
    setUrlImagenNueva('');
    setModalAbierto(true);
  };

  // Upload de imagen a Supabase Storage
  const subirArchivoImagen = async (file: File, destino: 'principal' | number) => {
    setSubiendoImagen(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const nombreArchivo = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('imagenes_productos')
        .upload(nombreArchivo, file, { cacheControl: '3600', upsert: false });
      if (uploadError) { alert('Error al subir: ' + uploadError.message); return; }
      const { data: { publicUrl } } = supabase.storage.from('imagenes_productos').getPublicUrl(nombreArchivo);
      if (destino === 'principal') {
        setFormulario(prev => ({ ...prev, imagen: publicUrl }));
      } else {
        setImagenesExtra(prev => { const n = [...prev]; n[destino] = publicUrl; return n; });
      }
      mostrarToast('✅ Imagen subida a la nube');
    } catch { alert('Error inesperado al subir'); }
    finally { setSubiendoImagen(false); }
  };

  const agregarUrlImagen = () => {
    if (!urlImagenNueva.trim() || imagenesExtra.length >= MAX_IMAGENES_EXTRA) return;
    setImagenesExtra(prev => [...prev, urlImagenNueva.trim()]);
    setUrlImagenNueva('');
  };

  const handleGuardarFormulario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formulario.nombre.trim() || !formulario.precio_minorista) {
      alert('Completá el nombre y el precio minorista.');
      return;
    }
    const payload = {
      nombre: formulario.nombre.trim(),
      categoria: formulario.categoria.trim() || 'Varios',
      descripcion: formulario.descripcion.trim() || null,
      precio_minorista: Number(formulario.precio_minorista),
      precio_mayorista: formulario.precio_mayorista ? Number(formulario.precio_mayorista) : null,
      cantidad_minima_mayorista: formulario.cantidad_minima_mayorista ? Number(formulario.cantidad_minima_mayorista) : null,
      stock: Number(formulario.stock) || 0,
      imagen: formulario.imagen || null,
      imagenes: imagenesExtra.filter(Boolean),
    };

    if (productoEnEdicion) {
      const { data, error } = await supabase.from('productos').update(payload).eq('id', productoEnEdicion.id).select().single();
      if (!error && data) {
        setProductos(prev => prev.map(p => p.id === productoEnEdicion.id ? data as Producto : p));
        setModalAbierto(false);
        mostrarToast('✅ Producto actualizado');
      } else { alert('Error: ' + error?.message); }
    } else {
      const { data, error } = await supabase.from('productos').insert(payload).select().single();
      if (!error && data) {
        setProductos(prev => [data as Producto, ...prev]);
        setModalAbierto(false);
        mostrarToast('✅ Producto creado');
      } else { alert('Error: ' + error?.message); }
    }
  };

  // ============ PANTALLA DE LOGIN ============
  if (!autenticado) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-xl p-8 w-full max-w-sm">
          <div className="flex items-center gap-3 mb-6">
            <img src="/img/logo.png" alt="Logo" className="w-12 h-12 rounded-full object-cover border-2 border-amber-300" onError={(e) => (e.currentTarget.style.display = 'none')} />
            <div>
              <h1 className="text-lg font-extrabold text-stone-900 leading-none">Panel Admin</h1>
              <p className="text-xs text-stone-500">Sahumerios Noema</p>
            </div>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1">PIN de acceso</label>
              <input
                type="password" maxLength={8} placeholder="••••"
                value={pinIngresado}
                onChange={(e) => { setPinIngresado(e.target.value); setErrorPin(false); }}
                className={`w-full text-center text-2xl tracking-widest font-mono py-3 px-4 rounded-xl border ${errorPin ? 'border-red-400 bg-red-50' : 'border-stone-300 bg-stone-50'} focus:outline-none focus:ring-2 focus:ring-amber-700`}
                autoFocus
              />
              {errorPin && <p className="text-red-600 text-xs mt-1">PIN incorrecto.</p>}
            </div>
            <button type="submit" className="w-full bg-amber-900 hover:bg-amber-800 text-white font-bold py-3 rounded-xl transition-colors">
              Ingresar
            </button>
          </form>
          <div className="mt-5 pt-4 border-t border-stone-100">
            <Link href="/" className="text-xs text-stone-500 hover:text-stone-800">← Volver a la tienda</Link>
          </div>
        </div>
      </div>
    );
  }

  // ============ PANEL PRINCIPAL ============
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      {/* Toast */}
      {mensajeToast && (
        <div className="fixed top-5 right-5 z-50 bg-stone-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2">
          <span>{mensajeToast}</span>
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/img/logo.png" alt="Logo" className="w-10 h-10 rounded-full object-cover border-2 border-amber-300" onError={(e) => (e.currentTarget.style.display = 'none')} />
            <div>
              <h1 className="text-lg font-extrabold text-stone-900 leading-none">Panel de Control</h1>
              <p className="text-[11px] text-stone-500">Sahumerios Noema</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pestanaActiva === 'stock' && (
              <button onClick={abrirModalCrear} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 px-3.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer">
                + Nuevo Producto
              </button>
            )}
            <Link href="/" className="bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold py-2 px-3 rounded-xl border border-stone-200">
              👁️ Ver Tienda
            </Link>
            <button onClick={handleLogout} className="text-stone-400 hover:text-stone-700 p-2 text-xs cursor-pointer">Salir</button>
          </div>
        </div>

        {/* Pestañas */}
        <div className="max-w-7xl mx-auto px-4 border-t border-stone-100 bg-stone-50/60 flex items-center gap-2 pt-2">
          {(['stock', 'ventas'] as const).map(tab => (
            <button key={tab} onClick={() => setPestanaActiva(tab)}
              className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-all cursor-pointer ${pestanaActiva === tab ? 'bg-white text-amber-950 border-t border-x border-stone-200 shadow-sm' : 'text-stone-500 hover:text-stone-900'}`}>
              {tab === 'stock' ? `📦 Inventario (${productos.length})` : '📈 Ventas'}
            </button>
          ))}
        </div>
      </header>

      {/* Contenido */}
      <main className="max-w-7xl mx-auto w-full px-4 py-6 flex-1 space-y-5">
        {pestanaActiva === 'stock' && (
          <>
            {/* Métricas */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total Productos', valor: totalProductos, sub: `${categorias.length - 1} categorías`, color: 'text-stone-900' },
                { label: 'Sin Stock 🚫', valor: sinStock, sub: 'productos agotados', color: 'text-red-600', onClick: () => setFiltroStock(filtroStock === 'agotados' ? 'todos' : 'agotados') },
                { label: 'Stock Bajo ⚠️', valor: stockBajo, sub: 'menos de 5 unidades', color: 'text-amber-700', onClick: () => setFiltroStock(filtroStock === 'bajo' ? 'todos' : 'bajo') },
                { label: 'Con Stock ✅', valor: productos.filter(p => (p.stock || 0) >= 5).length, sub: '5 o más unidades', color: 'text-emerald-700' },
              ].map((m, i) => (
                <div key={i} onClick={m.onClick} className={`bg-white p-4 rounded-2xl border border-stone-200 shadow-sm ${m.onClick ? 'cursor-pointer hover:border-amber-300' : ''}`}>
                  <p className="text-xs text-stone-500 font-semibold uppercase tracking-wider">{m.label}</p>
                  <p className={`text-2xl font-extrabold mt-1 ${m.color}`}>{m.valor}</p>
                  <p className="text-[11px] text-stone-400 mt-0.5">{m.sub}</p>
                </div>
              ))}
            </div>

            {/* Filtros */}
            <div className="flex flex-wrap gap-2 items-center">
              <input
                type="text" placeholder="🔍 Buscar producto..."
                value={busqueda} onChange={e => setBusqueda(e.target.value)}
                className="border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-700 w-full sm:w-64"
              />
              <div className="flex gap-1.5 flex-wrap">
                {categorias.map(cat => (
                  <button key={cat} onClick={() => setCategoriaSeleccionada(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${categoriaSeleccionada === cat ? 'bg-amber-900 text-white border-amber-900' : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-50'}`}>
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Tabla de productos */}
            {cargando ? (
              <div className="flex items-center justify-center py-20">
                <div className="w-8 h-8 border-4 border-amber-700 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-stone-50 border-b border-stone-200">
                    <tr>
                      <th className="text-left px-4 py-3 text-xs font-bold text-stone-500 uppercase tracking-wider">Producto</th>
                      <th className="text-center px-3 py-3 text-xs font-bold text-stone-500 uppercase tracking-wider hidden sm:table-cell">Categoría</th>
                      <th className="text-center px-3 py-3 text-xs font-bold text-stone-500 uppercase tracking-wider">Stock</th>
                      <th className="text-right px-3 py-3 text-xs font-bold text-stone-500 uppercase tracking-wider hidden md:table-cell">Precio</th>
                      <th className="text-center px-4 py-3 text-xs font-bold text-stone-500 uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {productosFiltrados.map(prod => (
                      <tr key={prod.id} className={`hover:bg-stone-50 transition-colors ${(prod.stock || 0) === 0 ? 'bg-red-50/40' : ''}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {prod.imagen ? (
                              <img
                                key={prod.imagen}
                                src={prod.imagen}
                                alt={prod.nombre}
                                className="w-10 h-10 object-cover rounded-lg border border-stone-200 flex-shrink-0 bg-stone-100"
                                onError={e => (e.currentTarget.style.display = 'none')}
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg border border-dashed border-stone-300 bg-stone-50 flex items-center justify-center text-stone-400 text-xs flex-shrink-0">
                                📷
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-stone-900 text-sm leading-tight">{prod.nombre}</p>
                              {prod.descripcion && (
                                <p className="text-xs text-stone-400 mt-0.5 line-clamp-1">{prod.descripcion}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center hidden sm:table-cell">
                          <span className="bg-stone-100 text-stone-700 text-[11px] font-semibold px-2 py-0.5 rounded-full">{prod.categoria}</span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => ajustarStock(prod, -1)} className="w-6 h-6 rounded-full bg-stone-100 hover:bg-red-100 text-stone-700 flex items-center justify-center font-bold text-xs cursor-pointer transition-colors">−</button>
                            <span className={`font-bold text-sm w-8 text-center ${(prod.stock || 0) === 0 ? 'text-red-600' : (prod.stock || 0) < 5 ? 'text-amber-600' : 'text-emerald-700'}`}>
                              {guardandoId === prod.id ? '…' : (prod.stock || 0)}
                            </span>
                            <button onClick={() => ajustarStock(prod, 1)} className="w-6 h-6 rounded-full bg-stone-100 hover:bg-emerald-100 text-stone-700 flex items-center justify-center font-bold text-xs cursor-pointer transition-colors">+</button>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right hidden md:table-cell">
                          <p className="font-bold text-stone-900">${prod.precio_minorista.toLocaleString('es-AR')}</p>
                          {prod.precio_mayorista && (
                            <p className="text-xs text-orange-700 font-semibold">${prod.precio_mayorista.toLocaleString('es-AR')} mayor</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => abrirModalEditar(prod)} className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold cursor-pointer transition-colors" title="Editar">✏️</button>
                            <button onClick={() => eliminarProducto(prod)} className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs cursor-pointer transition-colors" title="Eliminar">🗑️</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {productosFiltrados.length === 0 && (
                  <div className="py-12 text-center text-stone-400">
                    <p className="text-3xl mb-2">📦</p>
                    <p className="font-medium">No se encontraron productos</p>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {pestanaActiva === 'ventas' && (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-stone-400">
            <p className="text-4xl mb-3">📈</p>
            <p className="font-semibold text-stone-600">Sección de ventas</p>
            <p className="text-sm mt-1">Próximamente disponible con historial completo desde Supabase.</p>
          </div>
        )}
      </main>

      {/* ============ MODAL CREAR/EDITAR PRODUCTO ============ */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 pb-3 border-b border-stone-200 sticky top-0 bg-white z-10">
              <h3 className="text-base font-bold text-stone-900">
                {productoEnEdicion ? '✏️ Editar Producto' : '+ Nuevo Producto'}
              </h3>
              <button onClick={() => setModalAbierto(false)} className="text-stone-400 hover:text-stone-800 text-lg cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleGuardarFormulario} className="p-6 space-y-4 text-xs">
              {/* Nombre */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Nombre *</label>
                <input type="text" required placeholder="Ej: Florero Facetado"
                  value={formulario.nombre} onChange={e => setFormulario({ ...formulario, nombre: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700"
                />
              </div>

              {/* Descripción */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Descripción <span className="text-stone-400 font-normal">(opcional)</span></label>
                <textarea
                  rows={3}
                  placeholder="Ej: Florero de yeso pintado a mano, ideal para decoración. Medidas: 15cm de alto."
                  value={formulario.descripcion}
                  onChange={e => setFormulario({ ...formulario, descripcion: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700 resize-none"
                />
                <p className="text-stone-400 mt-1">Esta descripción aparece en el popup del producto en la tienda.</p>
              </div>

              {/* Categoría */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Categoría *</label>
                <select value={formulario.categoria} onChange={e => setFormulario({ ...formulario, categoria: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700">
                  {categoriasSelect.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {/* Precios y Stock en grilla */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Precio Minorista *</label>
                  <input type="number" required min="0" placeholder="800"
                    value={formulario.precio_minorista} onChange={e => setFormulario({ ...formulario, precio_minorista: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Precio Mayorista</label>
                  <input type="number" min="0" placeholder="550"
                    value={formulario.precio_mayorista} onChange={e => setFormulario({ ...formulario, precio_mayorista: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Cant. mínima mayorista</label>
                  <input type="number" min="1" placeholder="20"
                    value={formulario.cantidad_minima_mayorista} onChange={e => setFormulario({ ...formulario, cantidad_minima_mayorista: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Stock inicial</label>
                  <input type="number" min="0" placeholder="10"
                    value={formulario.stock} onChange={e => setFormulario({ ...formulario, stock: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700"
                  />
                </div>
              </div>

              {/* Imágenes */}
              <div>
                <label className="block font-semibold text-stone-700 mb-2">📷 Imágenes <span className="text-stone-400 font-normal">(máx. 3 en total)</span></label>

                {/* Principal */}
                <p className="text-[11px] text-stone-500 uppercase font-semibold mb-1">Imagen Principal</p>
                <div className="flex gap-2 items-start mb-3">
                  {formulario.imagen && (
                    <img key={formulario.imagen} src={formulario.imagen} alt="Principal" className="w-16 h-16 object-cover rounded-xl border border-stone-200 flex-shrink-0" onError={e => (e.currentTarget.style.display = 'none')} />
                  )}
                  <div className="flex-1 flex flex-col gap-1.5">
                    <label className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border-2 border-dashed cursor-pointer transition-colors text-stone-600 ${subiendoImagen ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-stone-300 hover:border-amber-400 hover:bg-amber-50'}`}>
                      {subiendoImagen ? '⏳ Subiendo...' : '📁 Subir archivo'}
                      <input type="file" accept="image/*" className="hidden" disabled={subiendoImagen}
                        onChange={e => { const f = e.target.files?.[0]; if (f) subirArchivoImagen(f, 'principal'); e.target.value = ''; }} />
                    </label>
                    <input type="text" placeholder="O pegá una URL de imagen..."
                      value={formulario.imagen} onChange={e => setFormulario({ ...formulario, imagen: e.target.value })}
                      className="w-full p-2 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700 font-mono text-[10px]"
                    />
                  </div>
                </div>

                {/* Extras */}
                <p className="text-[11px] text-stone-500 uppercase font-semibold mb-1">Fotos Adicionales ({imagenesExtra.length}/{MAX_IMAGENES_EXTRA})</p>
                {imagenesExtra.length > 0 && (
                  <div className="flex gap-2 mb-2">
                    {imagenesExtra.map((img, i) => (
                      <div key={`${img}-${i}`} className="relative group">
                        <img src={img} alt={`Extra ${i + 1}`} className="w-14 h-14 object-cover rounded-xl border-2 border-stone-200" onError={e => (e.currentTarget.style.display = 'none')} />
                        <button type="button" onClick={() => setImagenesExtra(prev => prev.filter((_, idx) => idx !== i))}
                          className="absolute -top-1.5 -right-1.5 bg-red-500 text-white w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
                      </div>
                    ))}
                  </div>
                )}
                {imagenesExtra.length < MAX_IMAGENES_EXTRA && (
                  <div className="flex flex-col gap-1.5">
                    <label className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border-2 border-dashed cursor-pointer transition-colors text-stone-600 ${subiendoImagen ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-stone-300 hover:border-amber-400 hover:bg-amber-50'}`}>
                      {subiendoImagen ? '⏳ Subiendo...' : '📁 Subir foto extra'}
                      <input type="file" accept="image/*" className="hidden" disabled={subiendoImagen}
                        onChange={e => { const f = e.target.files?.[0]; if (f) subirArchivoImagen(f, imagenesExtra.length); e.target.value = ''; }} />
                    </label>
                    <div className="flex gap-1.5">
                      <input type="text" placeholder="O pegá una URL..." value={urlImagenNueva}
                        onChange={e => setUrlImagenNueva(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); agregarUrlImagen(); } }}
                        className="flex-1 p-2 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700 font-mono text-[10px]"
                      />
                      <button type="button" onClick={agregarUrlImagen} className="px-3 py-2 bg-stone-700 hover:bg-stone-900 text-white text-xs font-bold rounded-xl cursor-pointer">+ Agregar</button>
                    </div>
                  </div>
                )}
              </div>

              {/* Botones */}
              <div className="pt-4 border-t border-stone-200 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setModalAbierto(false)} className="px-4 py-2.5 text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer font-semibold">
                  Cancelar
                </button>
                <button type="submit" disabled={subiendoImagen} className="px-5 py-2.5 bg-amber-900 hover:bg-amber-800 disabled:opacity-50 text-white rounded-xl shadow-md transition-colors cursor-pointer font-bold">
                  {subiendoImagen ? 'Subiendo foto...' : productoEnEdicion ? 'Guardar Cambios' : 'Crear Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}